import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Flow } from 'flow-sdk';
import { withBasePath } from './utils/basePath';
import {
  ScriptScene,
  Character,
  AspectRatioType,
  VideoProject,
  Slide,
  TimelapseType,
  CharacterConsistencyMode,
  VocalGender,
  OverlayPreset,
  MusicTrack,
  MediaAssetMode,
} from './types';
import {
  STYLE_PRESETS,
  VIDEO_FORMATS,
  VIDEO_PRESETS,
  DURATION_OPTIONS,
  CAMERA_ANGLES,
  LIGHTING_MODES,
  VOCAL_GENDERS,
  CONVERSATIONAL_VOICES,
  VOICE_TONES,
  snapDuration,
} from './constants';
import { extractAndUploadLastFrame } from './utils/VideoFrameExtractor';
import {
  buildTimedSubtitleCues,
  generateSubtitleFromVoiceover,
} from './utils/SubtitleEngine';
import { resolveMediaUrl } from './utils/mediaUrl';
import { TimelapseModal } from './components/TimelapseModal';
import { SceneDetailsModal } from './components/SceneDetailsModal';
import { GoogleFlowModal, FLOW_TOOL_URL } from './components/GoogleFlowModal';

type SidebarFilterTab = 'all' | 'cast' | 'vocal' | 'type' | 'timelapse' | 'audio';

interface StoryboardStudioProps {
  onClose: () => void;
  onImportProject: (project: VideoProject) => void;
  onOpenAgentHub?: () => void;
  characters: Character[];
  onAddCharacterPhoto?: () => void;
  onAddCharacterVideo?: () => void;
  onGenerateCharacter?: () => void;
  onRemoveCharacter?: (id: string) => void;
  isGeneratingChar?: boolean;
  musicTracks?: MusicTrack[];
  selectedMusicId?: string | null;
  onSelectMusic?: (id: string | null) => void;
  onUploadMusic?: () => void;
  onGenerateMusic?: (prompt: string, instrumental: boolean) => Promise<void>;
  isGeneratingMusic?: boolean;
  initialStyle?: string;
  initialPrompt?: string;
  initialCategory?: string;
  initialCategoryPreset?: string;
  initialFieldSelection?: string;
}

const SIDEBAR_TABS: Array<{ id: SidebarFilterTab; label: string; icon: string }> = [
  { id: 'all', label: 'ALL', icon: 'grid_view' },
  { id: 'cast', label: 'CAST', icon: 'manage_accounts' },
  { id: 'vocal', label: 'VOCAL', icon: 'mic' },
  { id: 'type', label: 'TYPE', icon: 'title' },
  { id: 'timelapse', label: 'TIME', icon: 'timelapse' },
  { id: 'audio', label: 'AUDIO', icon: 'music_note' },
];

const VIDEO_CATEGORIES = ['History', 'Documentary', 'Viral Shorts', 'Commercial', 'Explainer', 'Lifestyle'];

const TYPOGRAPHY_FONTS = ['Plus Jakarta Sans', 'Oswald', 'DM Sans', 'Playfair Display', 'JetBrains Mono'];
const TYPOGRAPHY_COLORS = ['#ffffff', '#fde047', '#38bdf8', '#fb7185', '#a3e635'];

const CastThumb: React.FC<{ char: Character }> = ({ char }) => {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let active = true;
    if (char.base64) {
      setUrl(`data:${char.mimeType};base64,${char.base64}`);
      return;
    }
    if (char.mediaId) {
      resolveMediaUrl(char.mediaId)
        .then((u) => {
          if (active) setUrl(u);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [char.base64, char.mediaId, char.mimeType]);

  if (!url) {
    return (
      <div className="w-full h-full bg-[#191a24] flex items-center justify-center text-zinc-500">
        <span className="material-symbols-outlined text-[18px]">person</span>
      </div>
    );
  }
  if (char.type === 'video') {
    return <video src={url} muted playsInline className="w-full h-full object-cover" />;
  }
  return <img src={url} alt={char.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />;
};

const DarkSelect: React.FC<{
  label: string;
  value: string;
  options: Array<string | { label: string; value: string }>;
  onChange: (val: string) => void;
  borderClass?: string;
}> = ({ label, value, options, onChange, borderClass = 'border-white/15' }) => {
  const normalized = options.map((o) => (typeof o === 'string' ? { label: o, value: o } : o));
  return (
    <div className={`rounded-xl bg-[#0e0f15] border ${borderClass} px-3 py-2 flex flex-col gap-0.5`}>
      <span className="text-[10px] font-medium text-zinc-400">{label}</span>
      <div className="relative flex items-center">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full appearance-none bg-transparent text-xs font-semibold text-white pr-6 focus:outline-none cursor-pointer"
        >
          {normalized.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-[#11121a] text-white">
              {opt.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none material-symbols-outlined text-[16px] text-zinc-400 absolute right-0">
          expand_more
        </span>
      </div>
    </div>
  );
};

export const StoryboardStudio: React.FC<StoryboardStudioProps> = ({
  onClose,
  onImportProject,
  onOpenAgentHub,
  characters,
  onAddCharacterPhoto,
  onAddCharacterVideo,
  onGenerateCharacter,
  onRemoveCharacter,
  isGeneratingChar = false,
  musicTracks = [],
  selectedMusicId = null,
  onSelectMusic,
  onUploadMusic,
  onGenerateMusic,
  isGeneratingMusic = false,
  initialStyle,
  initialPrompt = '',
  initialCategory,
  initialCategoryPreset,
  initialFieldSelection,
}) => {
  // Sidebar navigation filter
  const [sidebarTab, setSidebarTab] = useState<SidebarFilterTab>('all');

  // 1. Character Consistency Engine
  const [consistencyMode, setConsistencyMode] = useState<CharacterConsistencyMode>('none');
  const [primaryCharId, setPrimaryCharId] = useState<string>('');
  const [secondaryCharId, setSecondaryCharId] = useState<string>('');
  const [varyLocations, setVaryLocations] = useState(true);

  // 2. Frame Aspect Ratio
  const [aspectRatio, setAspectRatio] = useState<AspectRatioType>('16:9');

  // 3. Plan Masterpiece
  const [inputMode, setInputMode] = useState<'topic' | 'script' | 'transcript'>('topic');
  const [conceptInput, setConceptInput] = useState(initialPrompt);
  const [videoCategory, setVideoCategory] = useState(initialCategory || 'History');
  const [categoryPreset, setCategoryPreset] = useState(initialCategoryPreset || VIDEO_PRESETS[0].label);
  const [fieldSelection, setFieldSelection] = useState(initialFieldSelection || VIDEO_FORMATS[0].label);
  const [stylePreset, setStylePreset] = useState(initialStyle || STYLE_PRESETS[0].label);
  const [productionTarget, setProductionTarget] = useState<MediaAssetMode>('video');
  const [sceneEngine, setSceneEngine] = useState<'studio' | 'google_flow'>('studio');
  const [agentDirector, setAgentDirector] = useState<'offline-engine' | 'ollama-local' | 'antigravity' | 'claude' | 'codex' | 'grok'>('offline-engine');
  const [mcpHandoffNotice, setMcpHandoffNotice] = useState<{ providerName: string; prompt: string } | null>(null);
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [googleFlowModalState, setGoogleFlowModalState] = useState<{
    open: boolean;
    scenes: ScriptScene[];
    initialIndex: number;
  }>({ open: false, scenes: [], initialIndex: 0 });
  const [targetDuration, setTargetDuration] = useState(720);
  const [targetBeats, setTargetBeats] = useState(8);

  // 4. Global Vocal Blueprint
  const [vocalEnabled, setVocalEnabled] = useState(true);
  const [vocalGender, setVocalGender] = useState<VocalGender>('Male');
  const [narratorPersona, setNarratorPersona] = useState(CONVERSATIONAL_VOICES[0].name);
  const [voiceTone, setVoiceTone] = useState(VOICE_TONES[0]);

  // 5. Impact Typography
  const [typographyEnabled, setTypographyEnabled] = useState(true);
  const [typographyPreset, setTypographyPreset] = useState<OverlayPreset>('mrbeast');
  const [typographyFont, setTypographyFont] = useState(TYPOGRAPHY_FONTS[0]);
  const [typographyColor, setTypographyColor] = useState('#ffffff');

  // 6. Timelapse Dynamic Mode
  const [timelapseEnabled, setTimelapseEnabled] = useState(false);
  const [timelapseType, setTimelapseType] = useState<TimelapseType>('year');
  const [timelapseCounter, setTimelapseCounter] = useState('1000 BC');
  const [timelapseModalOpen, setTimelapseModalOpen] = useState(false);
  const [timelapseSceneId, setTimelapseSceneId] = useState<string | null>(null);

  // 7. Audio & Soundtrack
  const [autoMusicGen, setAutoMusicGen] = useState(true);
  const [trackFilter, setTrackFilter] = useState<'all' | 'instr' | 'vocal'>('all');
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  // Storyboard Canvas Scenes
  const [scenes, setScenes] = useState<ScriptScene[]>(() => [
    {
      id: crypto.randomUUID(),
      title: 'RETENTION HOOK',
      location: 'LIVING ROOM COUCH',
      prompt:
        'Dramatic opening visual hook capturing immediate viewer curiosity with warm rim lighting and shallow depth of field.',
      voiceover: 'Stop scrolling — what you are about to see changed history forever.',
      onScreenText: 'STOP SCROLLING',
      cameraAngle: CAMERA_ANGLES[0],
      lighting: LIGHTING_MODES[2],
      duration: 6,
      visualStyle: initialStyle || STYLE_PRESETS[0].label,
      vocalEnabled: true,
      voiceGender: 'Male',
      voicePersona: 'Atlas',
      voiceTone: 'Deep & Authoritative',
      generationPreference: 'video',
      status: 'idle',
      selected: true,
    },
  ]);

  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isBatchProducing, setIsBatchProducing] = useState(false);
  const [producingId, setProducingId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [showBlueprintModal, setShowBlueprintModal] = useState(false);

  useEffect(() => {
    return () => {
      audioPreviewRef.current?.pause();
    };
  }, []);

  const selectedScenes = useMemo(() => scenes.filter((s) => s.selected !== false), [scenes]);
  const allSelected = scenes.length > 0 && selectedScenes.length === scenes.length;

  const filteredTracks = useMemo(() => {
    if (trackFilter === 'instr') return musicTracks.filter((t) => t.isInstrumental);
    if (trackFilter === 'vocal') return musicTracks.filter((t) => !t.isInstrumental);
    return musicTracks;
  }, [musicTracks, trackFilter]);

  const primaryChar = characters.find((c) => c.id === primaryCharId);
  const secondaryChar = characters.find((c) => c.id === secondaryCharId);

  const flashStatus = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => setStatusBanner((cur) => (cur === msg ? null : cur)), 3800);
  };

  const handleToggleSelectAll = () => {
    const nextVal = !allSelected;
    setScenes((prev) => prev.map((s) => ({ ...s, selected: nextVal })));
  };

  const handleDurationChange = (sec: number) => {
    setTargetDuration(sec);
    const suggested = Math.max(3, Math.min(84, Math.round(sec / 8.5)));
    setTargetBeats(suggested);
  };

  // Sync handlers matching sidebar buttons
  const handleEnforceConsistency = () => {
    setScenes((prev) =>
      prev.map((s) => ({
        ...s,
        characterConsistencyMode: consistencyMode,
        characterId: consistencyMode === 'primary' || consistencyMode === 'both' ? primaryCharId || undefined : undefined,
        secondaryCharacterId:
          consistencyMode === 'secondary' || consistencyMode === 'both' ? secondaryCharId || undefined : undefined,
        decoupleEnvironment: varyLocations,
      })),
    );
    flashStatus(`Enforced "${consistencyMode.toUpperCase()}" cast consistency across ${scenes.length} beats.`);
  };

  const handleSyncStyleVariant = () => {
    setScenes((prev) => prev.map((s) => ({ ...s, visualStyle: stylePreset })));
    flashStatus(`Synced visual style "${stylePreset}" to all beats.`);
  };

  const handleSyncProductionTarget = () => {
    const pref = productionTarget === 'stills' ? 'still' : productionTarget === 'motion' ? 'animate' : 'video';
    setScenes((prev) => prev.map((s) => ({ ...s, generationPreference: pref })));
    flashStatus(`Synced production target (${pref.toUpperCase()}) across all beats.`);
  };

  const handleSyncVocalToAll = () => {
    setScenes((prev) =>
      prev.map((s) => ({
        ...s,
        vocalEnabled,
        voiceGender: vocalGender,
        voicePersona: narratorPersona,
        voiceTone,
      })),
    );
    flashStatus(`Synced ${narratorPersona} (${vocalGender} • ${voiceTone}) to all beats.`);
  };

  const handlePopulateOnScreenText = () => {
    setScenes((prev) =>
      prev.map((s) => {
        if (s.onScreenText?.trim()) return s;
        const words = (s.voiceover || s.title).replace(/[^\w\s-]/g, '').split(/\s+/).filter(Boolean);
        const punch = words.slice(0, 3).join(' ').toUpperCase() || s.title.toUpperCase();
        return { ...s, onScreenText: punch };
      }),
    );
    setTypographyEnabled(true);
    flashStatus('Populated punchy on-screen text across all beats.');
  };

  const handleSyncTimelapseAll = () => {
    setTimelapseEnabled(true);
    setScenes((prev) =>
      prev.map((s, idx) => {
        let label = timelapseCounter;
        if (timelapseType === 'day') label = `Day ${idx + 1}`;
        else if (timelapseType === 'progress') label = `${Math.round(((idx + 1) / Math.max(1, prev.length)) * 100)}%`;
        else if (timelapseType === 'clock') label = `${String((6 + idx * 3) % 24).padStart(2, '0')}:00`;
        return {
          ...s,
          timelapseEnabled: true,
          timelapseType,
          timelapseText: idx === 0 ? timelapseCounter : label,
        };
      }),
    );
    flashStatus(`Synced Timelapse HUD (${timelapseType.toUpperCase()}) across all beats.`);
  };

  const handleOrchestrateBlueprint = async () => {
    const topicText = conceptInput.trim() || `${videoCategory}: ${categoryPreset}`;
    setIsPlanning(true);
    setMcpHandoffNotice(null);
    const agentLabels: Record<typeof agentDirector, string> = {
      'offline-engine': 'Offline Local Director',
      'ollama-local': 'Local Ollama Model',
      antigravity: 'Antigravity Agent',
      claude: 'Claude Code',
      codex: 'OpenAI Codex',
      grok: 'Grok',
    };
    setStatusBanner(`Orchestrating storyboard blueprint with ${agentLabels[agentDirector]}...`);
    const count = Math.max(3, Math.min(12, targetBeats));
    const genPref = productionTarget === 'stills' ? 'still' : productionTarget === 'motion' ? 'animate' : 'video';

    const buildSceneItem = (item: any, idx: number): ScriptScene => ({
      id: crypto.randomUUID(),
      title: String(item.title || `SCENE BEAT ${idx + 1}`).toUpperCase(),
      location: String(item.location || 'STUDIO SET').toUpperCase(),
      prompt: String(item.prompt || `${stylePreset} visual of ${topicText}`),
      voiceover: String(item.voiceover || ''),
      onScreenText: typographyEnabled ? String(item.onScreenText || '').toUpperCase() : '',
      cameraAngle: String(item.cameraAngle || CAMERA_ANGLES[idx % CAMERA_ANGLES.length]),
      lighting: String(item.lighting || LIGHTING_MODES[idx % LIGHTING_MODES.length]),
      duration: snapDuration(Number(item.duration) || 6),
      visualStyle: stylePreset,
      vocalEnabled,
      voiceGender: vocalGender,
      voicePersona: narratorPersona,
      voiceTone,
      characterConsistencyMode: consistencyMode,
      characterId: primaryCharId || undefined,
      secondaryCharacterId: secondaryCharId || undefined,
      decoupleEnvironment: varyLocations,
      timelapseEnabled,
      timelapseType: timelapseEnabled ? timelapseType : 'none',
      timelapseText: timelapseEnabled ? timelapseCounter : undefined,
      generationPreference: genPref,
      status: 'idle',
      selected: true,
    });

    try {
      if (agentDirector !== 'offline-engine') {
        const dispatchRes = await fetch(withBasePath('/api/agents/dispatch'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: agentDirector,
            concept: topicText,
            stylePreset,
            aspectRatio,
            beatCount: count,
            category: videoCategory,
            format: fieldSelection,
            voiceTone,
          }),
        });
        const dispatchData = await dispatchRes.json();
        if (dispatchData.mode === 'mcp_handoff') {
          setMcpHandoffNotice({
            providerName: dispatchData.providerName || agentLabels[agentDirector],
            prompt: dispatchData.handoffPrompt || '',
          });
          flashStatus(`${agentLabels[agentDirector]} is ready via MCP handoff — copy the prompt or connect in Agent Connectors Hub.`);
          setIsPlanning(false);
          return;
        }
        if (dispatchData.mode === 'direct' && Array.isArray(dispatchData.scenes) && dispatchData.scenes.length > 0) {
          setScenes(dispatchData.scenes.map(buildSceneItem));
          flashStatus(`${agentLabels[agentDirector]} orchestrated ${dispatchData.scenes.length} storyboard scenes.`);
          setShowBlueprintModal(true);
          setIsPlanning(false);
          return;
        }
        if (dispatchData.error) {
          throw new Error(dispatchData.error);
        }
      }

      const castNote =
        consistencyMode !== 'none' && (primaryChar || secondaryChar)
          ? `Lock character identity (${[primaryChar?.name, secondaryChar?.name].filter(Boolean).join(' & ')}). ${
              varyLocations ? 'Vary locations naturally per beat.' : 'Keep consistent environment.'
            }`
          : '';
      const timelapseNote = timelapseEnabled
        ? `Incorporate timelapse progression (${timelapseType}, starting at ${timelapseCounter}).`
        : '';

      const { text } = await Flow.generate.text(
        `You are an elite retention video director.
Mode: ${inputMode}
Premise / Script: """${topicText}"""
Category: ${videoCategory} | Preset: ${categoryPreset} | Format: ${fieldSelection}
Visual Style: ${stylePreset} | Aspect Ratio: ${aspectRatio} | Production Target: ${productionTarget}
Vocal Narrator: ${vocalEnabled ? `${vocalGender} (${narratorPersona}, ${voiceTone})` : 'None'}
On-Screen Typography: ${typographyEnabled ? `Enabled (${typographyPreset})` : 'Disabled'}
Beat Count: ${count}
${castNote}
${timelapseNote}

Return ONLY a valid JSON array of ${count} scene objects with keys:
- title (short uppercase 2-5 word beat title, first beat should be a sharp retention hook)
- location (descriptive uppercase set location)
- prompt (vivid detailed visual generation prompt written in ${stylePreset} style with camera movement, subject action, lighting, and atmosphere)
- voiceover (literal spoken narration sentence matching the tone)
- onScreenText (2-4 word uppercase viral overlay callout)
- cameraAngle (one of: ${CAMERA_ANGLES.join(', ')})
- lighting (one of: ${LIGHTING_MODES.join(', ')})
- duration (4, 6, or 8)`,
        { thinkingLevel: 'medium' },
      );

      const match = text.match(/\[[\s\S]*\]/);
      const parsed = match ? JSON.parse(match[0]) : [];

      if (Array.isArray(parsed) && parsed.length > 0) {
        setScenes(parsed.map(buildSceneItem));
        flashStatus(`Blueprint orchestrated with ${parsed.length} scenes.`);
        setShowBlueprintModal(true);
      } else {
        throw new Error('Empty blueprint array');
      }

      if (autoMusicGen && onGenerateMusic) {
        onGenerateMusic(`${videoCategory} ${categoryPreset} score`, trackFilter !== 'vocal').catch(() => {});
      }
    } catch {
      const fallbackBeats = Array.from({ length: Math.min(4, count) }, (_, idx) =>
        buildSceneItem(
          {
            title:
              idx === 0
                ? 'RETENTION HOOK'
                : idx === 1
                  ? 'CORE REVEAL'
                  : idx === 2
                    ? 'ESCALATION MOMENT'
                    : 'FINAL PAYOFF',
            location:
              idx === 0
                ? `${videoCategory.toUpperCase()} OPENING STAGE`
                : idx === 1
                  ? `${categoryPreset.toUpperCase()} ENVIRONMENT`
                  : idx === 2
                    ? 'DRAMATIC CONTRAST SET'
                    : 'CLIMAX HORIZON VIEW',
            prompt: `${stylePreset} style, ${CAMERA_ANGLES[idx % CAMERA_ANGLES.length].toLowerCase()} capturing ${topicText}. ${LIGHTING_MODES[idx % LIGHTING_MODES.length]} illumination, rich textures, crisp composition framed for ${aspectRatio}.`,
            voiceover:
              idx === 0
                ? `Stop and look closely — ${topicText} is about to challenge everything you expected.`
                : idx === 1
                  ? `Here is the hidden turning point inside ${categoryPreset} that most people miss.`
                  : idx === 2
                    ? `Watch how the tension builds frame by frame as the story accelerates.`
                    : `And that is the unforgettable moment that defines ${topicText}.`,
            onScreenText:
              idx === 0
                ? 'STOP AND WATCH'
                : idx === 1
                  ? 'THE HIDDEN TRUTH'
                  : idx === 2
                    ? 'TURNING POINT'
                    : 'REMEMBER THIS',
            duration: 6,
          },
          idx,
        ),
      );
      setScenes(fallbackBeats);
      flashStatus(`Blueprint orchestrated with ${fallbackBeats.length} scenes.`);
      setShowBlueprintModal(true);
    } finally {
      setIsPlanning(false);
    }
  };

  const produceSingleScene = async (scene: ScriptScene, prevEndFrameMediaId?: string): Promise<ScriptScene> => {
    setProducingId(scene.id);
    setScenes((prev) => prev.map((s) => (s.id === scene.id ? { ...s, status: 'generating' } : s)));
    try {
      const refIds: string[] = [];
      const actorDescriptions: string[] = [];
      if ((consistencyMode === 'primary' || consistencyMode === 'both') && primaryChar) {
        if (primaryChar.mediaId) refIds.push(primaryChar.mediaId);
        actorDescriptions.push(`${primaryChar.name} (${primaryChar.traits.join(', ')})`);
      }
      if ((consistencyMode === 'secondary' || consistencyMode === 'both') && secondaryChar) {
        if (secondaryChar.mediaId) refIds.push(secondaryChar.mediaId);
        actorDescriptions.push(`${secondaryChar.name} (${secondaryChar.traits.join(', ')})`);
      }

      const actorClause = actorDescriptions.length ? `Cast: ${actorDescriptions.join(' and ')}. ` : '';
      const bakedClause = typographyEnabled && scene.onScreenText ? `Bake text: "${scene.onScreenText}"` : '';
      const fullPrompt = `${actorClause}${scene.prompt}. Location: ${scene.location || 'Studio'}. Style: ${scene.visualStyle || stylePreset}. ${bakedClause}`;

      const wantStill = scene.generationPreference === 'still' || productionTarget === 'stills';
      const media = wantStill
        ? await Flow.generate.image({
            prompt: fullPrompt,
            aspectRatio,
            referenceImageMediaIds: refIds.length ? refIds : undefined,
          })
        : await Flow.generate.video({
            prompt: fullPrompt,
            aspectRatio,
            durationSeconds: scene.duration,
            firstFrameImageMediaId: prevEndFrameMediaId,
            referenceImageMediaIds: refIds.length ? refIds : undefined,
          });

      const updated: ScriptScene = {
        ...scene,
        status: 'done',
        imageSrc: `data:${media.mimeType};base64,${media.base64}`,
        videoResult: {
          id: crypto.randomUUID(),
          name: scene.title,
          mediaId: media.mediaId,
          base64: media.base64,
          mimeType: media.mimeType,
          type: media.type === 'video' ? 'video' : 'image',
          prompt: fullPrompt,
          onScreenText: scene.onScreenText,
          mode: 'storyboard',
          duration: scene.duration,
          timestamp: Date.now(),
        },
      };
      setScenes((prev) => prev.map((s) => (s.id === scene.id ? updated : s)));
      return updated;
    } catch {
      setScenes((prev) => prev.map((s) => (s.id === scene.id ? { ...s, status: 'idle' } : s)));
      return scene;
    } finally {
      setProducingId(null);
    }
  };

  const handleOpenGoogleFlow = (targetScenes: ScriptScene[], initialIndex = 0) => {
    if (targetScenes.length === 0) return;
    setGoogleFlowModalState({ open: true, scenes: targetScenes, initialIndex });
  };

  const handleAttachGoogleFlowMedia = (
    sceneId: string,
    media: { mediaId: string; base64: string; mimeType: string; name: string; type: 'image' | 'video' },
  ) => {
    const dataUrl = `data:${media.mimeType};base64,${media.base64}`;
    setScenes((prev) =>
      prev.map((s) =>
        s.id === sceneId
          ? {
              ...s,
              status: 'done',
              imageSrc: dataUrl,
              videoResult: {
                id: crypto.randomUUID(),
                name: media.name,
                mediaId: media.mediaId,
                base64: media.base64,
                mimeType: media.mimeType,
                type: media.type === 'video' ? 'video' : 'image',
                prompt: s.prompt,
                onScreenText: s.onScreenText,
                mode: 'google_flow',
                duration: s.duration,
                timestamp: Date.now(),
              },
            }
          : s,
      ),
    );
    flashStatus(`Imported Google Flow clip "${media.name}" onto beat.`);
  };

  const handleProduceSelected = async () => {
    if (selectedScenes.length === 0) return;
    if (sceneEngine === 'google_flow') {
      handleOpenGoogleFlow(selectedScenes, 0);
      return;
    }
    setIsBatchProducing(true);
    let lastFrameId: string | undefined;
    try {
      for (let i = 0; i < selectedScenes.length; i++) {
        const sc = selectedScenes[i];
        setStatusBanner(`Producing beat ${i + 1} of ${selectedScenes.length}: ${sc.title}...`);
        const done = await produceSingleScene(sc, lastFrameId);
        if (!varyLocations && done.videoResult?.type === 'video' && done.videoResult.base64) {
          const frame = await extractAndUploadLastFrame(done.videoResult.base64, done.videoResult.mimeType);
          if (frame?.mediaId) lastFrameId = frame.mediaId;
        }
      }
      flashStatus(`Produced ${selectedScenes.length} selected storyboard beat(s).`);
    } finally {
      setIsBatchProducing(false);
    }
  };

  const handleGalleryImportSingle = async (sceneId: string) => {
    try {
      const media = await Flow.media.select({ filter: 'all' });
      const dataUrl = `data:${media.mimeType};base64,${media.base64}`;
      setScenes((prev) =>
        prev.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                status: 'done',
                imageSrc: dataUrl,
                videoResult: {
                  id: crypto.randomUUID(),
                  name: media.name,
                  mediaId: media.mediaId,
                  base64: media.base64,
                  mimeType: media.mimeType,
                  type: media.type === 'video' ? 'video' : 'image',
                  prompt: s.prompt,
                  mode: 'gallery',
                  duration: s.duration,
                  timestamp: Date.now(),
                },
              }
            : s,
        ),
      );
      flashStatus(`Loaded "${media.name}" onto beat.`);
    } catch {
      // canceled
    }
  };

  const handleBatchReplaceFootage = async () => {
    if (selectedScenes.length === 0) return;
    try {
      const files = await Flow.media.selectMultiple({ maxCount: selectedScenes.length, filter: 'all' });
      if (files.length === 0) return;
      const selectedIds = selectedScenes.map((s) => s.id);
      setScenes((prev) =>
        prev.map((s) => {
          const idx = selectedIds.indexOf(s.id);
          if (idx === -1) return s;
          const file = files[idx % files.length];
          return {
            ...s,
            status: 'done',
            imageSrc: `data:${file.mimeType};base64,${file.base64}`,
            videoResult: {
              id: crypto.randomUUID(),
              name: file.name,
              mediaId: file.mediaId,
              base64: file.base64,
              mimeType: file.mimeType,
              type: file.type === 'video' ? 'video' : 'image',
              prompt: s.prompt,
              mode: 'gallery',
              duration: s.duration,
              timestamp: Date.now(),
            },
          };
        }),
      );
      flashStatus(`Replaced footage on ${selectedScenes.length} selected beat(s).`);
    } catch {
      // canceled
    }
  };

  const handleBatchSetMode = (mode: 'video' | 'still') => {
    const selectedIds = new Set(selectedScenes.map((s) => s.id));
    setScenes((prev) => prev.map((s) => (selectedIds.has(s.id) ? { ...s, generationPreference: mode } : s)));
    flashStatus(`Set ${selectedScenes.length} beat(s) to ${mode.toUpperCase()}.`);
  };

  const handleBatchDeleteSelected = () => {
    if (selectedScenes.length === 0) return;
    const selectedIds = new Set(selectedScenes.map((s) => s.id));
    setScenes((prev) => prev.filter((s) => !selectedIds.has(s.id)));
  };

  const handleAddSceneBeat = () => {
    const nextNum = scenes.length + 1;
    setScenes((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        title: `SCENE BEAT ${nextNum}`,
        location: 'NEW LOCATION',
        prompt: `Cinematic beat ${nextNum} continuing the visual narrative in ${stylePreset} aesthetic.`,
        voiceover: '',
        onScreenText: typographyEnabled ? `BEAT ${nextNum}` : '',
        cameraAngle: CAMERA_ANGLES[nextNum % CAMERA_ANGLES.length],
        lighting: LIGHTING_MODES[nextNum % LIGHTING_MODES.length],
        duration: 6,
        visualStyle: stylePreset,
        vocalEnabled,
        voiceGender: vocalGender,
        voicePersona: narratorPersona,
        voiceTone,
        timelapseEnabled,
        timelapseType: timelapseEnabled ? timelapseType : 'none',
        timelapseText: timelapseEnabled ? timelapseCounter : undefined,
        generationPreference: productionTarget === 'stills' ? 'still' : 'video',
        status: 'idle',
        selected: true,
      },
    ]);
  };

  const handlePushToTimeline = () => {
    if (scenes.length === 0) return;
    const slides: Slide[] = scenes.map((s) => ({
      id: s.id,
      title: s.title,
      mediaId: s.videoResult?.mediaId,
      imageSrc: s.imageSrc,
      imagePrompt: s.prompt,
      videoPrompt: s.prompt,
      location: s.location,
      duration: s.duration,
      voiceover: s.voiceover || '',
      vocalEnabled: s.vocalEnabled ?? vocalEnabled,
      voiceGender: s.voiceGender || vocalGender,
      voicePersona: s.voicePersona || narratorPersona,
      voiceTone: s.voiceTone || voiceTone,
      subtitle: generateSubtitleFromVoiceover(s.voiceover),
      onScreenText: s.onScreenText,
      cameraAngle: s.cameraAngle,
      lighting: s.lighting,
      visualStyle: s.visualStyle || stylePreset,
      characterId: s.characterId || primaryCharId || undefined,
      secondaryCharacterId: s.secondaryCharacterId || secondaryCharId || undefined,
      characterConsistencyMode: s.characterConsistencyMode || consistencyMode,
      decoupleEnvironment: varyLocations,
      timelapseEnabled: s.timelapseEnabled,
      timelapseType: s.timelapseType,
      timelapseText: s.timelapseText,
      filter: 'none',
      transition: 'fade',
      transitionDuration: 0.4,
      sfx: 'none',
      sfxTriggerTime: 0,
    }));

    onImportProject({
      title: conceptInput.trim().slice(0, 40) || `${videoCategory} — ${categoryPreset}`,
      soundtrack: selectedMusicId || 'none',
      accentFont: typographyFont,
      stylePreset,
      aspectRatio,
      targetPlatform: aspectRatio === '9:16' ? 'Shorts / Reels' : 'YouTube',
      isUploadedVideoProject: false,
      autoSyncDurations: true,
      globalVfx: 'none',
      globalTransition: 'fade',
      globalTransitionDuration: 0.4,
      autoTransitionSfx: false,
      slides,
      mood: 'Cinematic',
      productionModel: 'VidCine Local Open-Source Engine',
      showFilmGrain: false,
      showLetterbox: aspectRatio === '16:9',
      globalVocalEnabled: vocalEnabled,
      characterConsistencyMode: consistencyMode,
      primaryCharacterId: primaryCharId || undefined,
      secondaryCharacterId: secondaryCharId || undefined,
      decoupleEnvironment: varyLocations,
      subtitleSettings: {
        enabled: typographyEnabled,
        fontFamily: typographyFont,
        fontSize: 24,
        fontColor: typographyColor,
        alignment: 'center',
        verticalMargin: 10,
        viralPreset: typographyPreset,
      },
    });
    onClose();
  };

  const togglePlayTrack = (track: MusicTrack) => {
    if (playingTrackId === track.id) {
      audioPreviewRef.current?.pause();
      setPlayingTrackId(null);
      return;
    }
    audioPreviewRef.current?.pause();
    const audio = new Audio(`data:${track.mimeType};base64,${track.base64}`);
    audioPreviewRef.current = audio;
    audio.onended = () => setPlayingTrackId(null);
    audio.play().catch(() => setPlayingTrackId(null));
    setPlayingTrackId(track.id);
  };

  const showSection = (section: SidebarFilterTab) => sidebarTab === 'all' || sidebarTab === section;
  const activeModalTimelapseScene = timelapseSceneId ? scenes.find((s) => s.id === timelapseSceneId) : null;

  return (
    <div className="fixed inset-0 z-[130] bg-[#050508] text-zinc-100 flex flex-col lg:flex-row overflow-hidden">
      {/* LEFT SIDEBAR: Retention Director / Visual Storyboard Director */}
      <aside className="w-full lg:w-[340px] xl:w-[356px] shrink-0 bg-[#090a0f] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col max-h-[52vh] lg:max-h-none">
        {/* Sidebar Top Brand Header */}
        <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[#7870ff] text-[22px]">psychology</span>
            <span className="text-sm font-bold text-white tracking-tight">Retention Director</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] flex items-center justify-center text-zinc-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Close Visual Storyboard Director"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Section Filter Pills Bar */}
        <div className="px-3 pb-3 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto dark-scrollbar shrink-0">
          {SIDEBAR_TABS.map((tab) => {
            const active = sidebarTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSidebarTab(tab.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold tracking-wide transition-all cursor-pointer ${
                  active
                    ? 'bg-[#635bff] text-white shadow-md shadow-indigo-950/60'
                    : 'bg-[#14151c] hover:bg-[#1c1d27] text-zinc-400 hover:text-zinc-200 border border-white/5'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Modular Control Stack */}
        <div className="flex-1 overflow-y-auto dark-scrollbar p-3.5 flex flex-col gap-4">
          {/* 1. CHARACTER CONSISTENCY ENGINE */}
          {showSection('cast') && (
            <section className="rounded-2xl border border-[#5b52ff]/45 bg-[#0e0f17] p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#8d85ff]">
                  <span className="material-symbols-outlined text-[18px]">group</span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider">
                    Character Consistency Engine
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-[#1e1d36] text-[9px] font-mono font-bold uppercase text-[#a8a2ff]">
                  {consistencyMode}
                </span>
              </div>

              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Literal Visual Matching is enforced: Every scene directly portrays the narration action with the focal character visible. Zero scene duplication.
              </p>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'none', title: 'NONE', sub: 'No cast lock' },
                    { id: 'primary', title: 'PRIMARY', sub: 'Lock 1st Actor' },
                    { id: 'secondary', title: 'SECONDARY', sub: 'Lock 2nd Actor' },
                    { id: 'both', title: 'BOTH ACTORS', sub: 'Dual Co-Stars' },
                  ] as const
                ).map((m) => {
                  const active = consistencyMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setConsistencyMode(m.id)}
                      className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#635bff] border-[#8882ff] text-white shadow-sm'
                          : 'bg-[#161722] border-white/10 text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      <div className="text-[10px] font-extrabold tracking-wide">{m.title}</div>
                      <div className={`text-[10px] mt-0.5 ${active ? 'text-indigo-100/90' : 'text-zinc-500'}`}>
                        {m.sub}
                      </div>
                    </button>
                  );
                })}
              </div>

              <DarkSelect
                label="Primary Actor (Lead)"
                value={primaryCharId}
                options={[
                  { label: 'Select Lead Actor', value: '' },
                  ...characters.map((c) => ({ label: c.name, value: c.id })),
                ]}
                onChange={setPrimaryCharId}
              />

              {(consistencyMode === 'secondary' || consistencyMode === 'both') && (
                <DarkSelect
                  label="Secondary Actor (Co-Star)"
                  value={secondaryCharId}
                  options={[
                    { label: 'Select Co-Star', value: '' },
                    ...characters.map((c) => ({ label: c.name, value: c.id })),
                  ]}
                  onChange={setSecondaryCharId}
                />
              )}

              {/* Vary Locations Green Card */}
              <div className="rounded-xl border border-emerald-500/45 bg-[#091a14] p-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-emerald-400">
                    <span className="material-symbols-outlined text-[16px]">landscape</span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">
                      Vary Locations Per Scene
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVaryLocations((v) => !v)}
                    className={`w-9 h-5 rounded-full relative transition-colors cursor-pointer ${
                      varyLocations ? 'bg-emerald-500' : 'bg-white/15'
                    }`}
                    aria-label="Toggle vary locations per scene"
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                        varyLocations ? 'left-4' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
                <p className="text-[10px] text-zinc-400 leading-relaxed">
                  Ensures environments &amp; rooms change naturally according to your script instead of locking to the reference image background.
                </p>
              </div>

              <button
                type="button"
                onClick={handleEnforceConsistency}
                className="w-full py-2.5 px-3 rounded-xl bg-[#181736] hover:bg-[#22204a] border border-[#5b52ff]/50 text-[10px] font-extrabold uppercase tracking-wider text-[#b6b0ff] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">sync</span>
                <span>Enforce Consistency Across Entire Blueprint</span>
              </button>

              {/* Inline Character Cast Roster */}
              <div className="pt-1 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Character Cast</span>
                  <div className="flex items-center gap-1.5">
                    {onGenerateCharacter && (
                      <button
                        type="button"
                        disabled={isGeneratingChar}
                        onClick={onGenerateCharacter}
                        className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-[#635bff]/30 text-zinc-200 flex items-center justify-center cursor-pointer"
                        title="Generate AI Actor"
                      >
                        <span className={`material-symbols-outlined text-[16px] ${isGeneratingChar ? 'animate-spin' : ''}`}>
                          psychology
                        </span>
                      </button>
                    )}
                    {onAddCharacterVideo && (
                      <button
                        type="button"
                        onClick={onAddCharacterVideo}
                        className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-[#635bff]/30 text-zinc-200 flex items-center justify-center cursor-pointer"
                        title="Import Reference Video"
                      >
                        <span className="material-symbols-outlined text-[16px]">movie</span>
                      </button>
                    )}
                    {onAddCharacterPhoto && (
                      <button
                        type="button"
                        onClick={onAddCharacterPhoto}
                        className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-[#635bff]/30 text-zinc-200 flex items-center justify-center cursor-pointer"
                        title="Import Actor Photo"
                      >
                        <span className="material-symbols-outlined text-[17px]">add</span>
                      </button>
                    )}
                  </div>
                </div>

                {characters.length === 0 ? (
                  <button
                    type="button"
                    onClick={onAddCharacterPhoto}
                    className="w-full py-6 rounded-xl border border-dashed border-white/10 bg-[#0b0c12] hover:border-[#635bff]/40 flex flex-col items-center justify-center gap-1.5 text-zinc-500 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[22px]">person_add</span>
                    <span className="text-[11px] font-medium text-zinc-400">Cast empty.</span>
                    <span className="text-[10px] text-zinc-500">Import stills or video references.</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {characters.map((char) => {
                      const isPicked = primaryCharId === char.id || secondaryCharId === char.id;
                      return (
                        <div
                          key={char.id}
                          onClick={() => {
                            if (primaryCharId === char.id) setPrimaryCharId('');
                            else if (!primaryCharId) {
                              setPrimaryCharId(char.id);
                              if (consistencyMode === 'none') setConsistencyMode('primary');
                            } else {
                              setSecondaryCharId(char.id);
                              setConsistencyMode('both');
                            }
                          }}
                          className={`group relative rounded-xl overflow-hidden border cursor-pointer ${
                            isPicked ? 'border-[#635bff] ring-1 ring-[#635bff]' : 'border-white/10'
                          }`}
                        >
                          <div className="aspect-square">
                            <CastThumb char={char} />
                          </div>
                          <div className="px-1.5 py-1 bg-black/75 text-[10px] font-semibold text-zinc-200 truncate">
                            {char.name}
                          </div>
                          {onRemoveCharacter && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveCharacter(char.id);
                              }}
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 text-zinc-300 hover:text-red-400 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[12px]">close</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 2. FRAME ASPECT RATIO */}
          {sidebarTab === 'all' && (
            <section className="rounded-2xl border border-[#5b52ff]/25 bg-[#0e0f17] p-3.5 flex flex-col gap-2.5">
              <span className="text-xs font-bold text-white">Frame Aspect Ratio</span>
              <div className="grid grid-cols-3 gap-2">
                {(['16:9', '9:16', '1:1'] as AspectRatioType[]).map((ar) => {
                  const active = aspectRatio === ar;
                  return (
                    <button
                      key={ar}
                      type="button"
                      onClick={() => setAspectRatio(ar)}
                      className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#635bff] text-white shadow-sm'
                          : 'bg-[#171822] hover:bg-[#1f202d] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {ar}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. PLAN MASTERPIECE */}
          {sidebarTab === 'all' && (
            <section className="rounded-2xl border border-white/10 bg-[#0e0f17] p-3.5 flex flex-col gap-3">
              <span className="text-xs font-bold text-white">Plan Masterpiece</span>

              {/* Topic | Script | Transcript Segmented Pill */}
              <div className="grid grid-cols-3 p-1 rounded-full bg-[#14151e] border border-white/10">
                {(
                  [
                    { id: 'topic', label: 'Topic' },
                    { id: 'script', label: 'Script' },
                    { id: 'transcript', label: 'Transcript' },
                  ] as const
                ).map((m) => {
                  const active = inputMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setInputMode(m.id)}
                      className={`py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        active ? 'bg-[#a6a9b2] text-[#090a0f]' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <textarea
                rows={4}
                value={conceptInput}
                onChange={(e) => setConceptInput(e.target.value)}
                placeholder={
                  inputMode === 'topic'
                    ? 'Describe your video topic or premise...'
                    : inputMode === 'script'
                      ? 'Paste your full narration script...'
                      : 'Paste raw video transcript or bullet notes...'
                }
                className="w-full p-3 rounded-xl bg-[#13141c] border border-white/10 focus:border-[#635bff] focus:outline-none text-xs text-zinc-100 placeholder:text-zinc-500 resize-y dark-scrollbar"
              />

              <DarkSelect
                label="Video Category"
                value={videoCategory}
                options={VIDEO_CATEGORIES}
                onChange={setVideoCategory}
              />

              <DarkSelect
                label="Category Preset"
                value={categoryPreset}
                options={VIDEO_PRESETS.map((p) => p.label)}
                onChange={setCategoryPreset}
              />

              <DarkSelect
                label="Field Selection"
                value={fieldSelection}
                options={VIDEO_FORMATS.map((f) => f.label)}
                onChange={setFieldSelection}
              />

              {/* Footage Style Sub-Box */}
              <div className="rounded-xl border border-[#5b52ff]/40 bg-[#111222] p-2.5 flex flex-col gap-2">
                <DarkSelect
                  label="Footage Style"
                  value={stylePreset}
                  options={STYLE_PRESETS.map((s) => s.label)}
                  onChange={setStylePreset}
                  borderClass="border-white/10"
                />
                <button
                  type="button"
                  onClick={handleSyncStyleVariant}
                  className="w-full py-2 rounded-lg bg-[#191936] hover:bg-[#24234f] border border-[#5b52ff]/40 text-[10px] font-extrabold uppercase tracking-wider text-[#aba6ff] transition-colors cursor-pointer"
                >
                  Sync Style &amp; Variant
                </button>
              </div>

              {/* Production Target Sub-Box */}
              <div className="rounded-xl border border-white/10 bg-[#11121a] p-2.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-zinc-200">Production Target</span>
                  <button
                    type="button"
                    onClick={handleSyncProductionTarget}
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#8882ff] hover:text-indigo-200 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">sync</span>
                    <span>Sync</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 p-1 rounded-xl bg-[#0a0b10] border border-white/10 gap-1">
                  {(
                    [
                      { id: 'video', label: 'Full Video', icon: 'videocam' },
                      { id: 'motion', label: 'Motion', icon: 'animation' },
                      { id: 'stills', label: 'Still', icon: 'image' },
                    ] as const
                  ).map((t) => {
                    const active = productionTarget === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setProductionTarget(t.id)}
                        className={`py-1.5 px-1 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          active ? 'bg-[#a6a9b2] text-[#090a0f]' : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px]">{t.icon}</span>
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-medium text-zinc-400">Scene Generator Engine</span>
                  <div className="grid grid-cols-2 p-1 rounded-xl bg-[#0a0b10] border border-white/10 gap-1">
                    <button
                      type="button"
                      onClick={() => setSceneEngine('studio')}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        sceneEngine === 'studio'
                          ? 'bg-[#635bff] text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">bolt</span>
                      <span>Instant Studio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSceneEngine('google_flow')}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        sceneEngine === 'google_flow'
                          ? 'bg-emerald-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">movie_filter</span>
                      <span>Google Flow</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <DarkSelect
                    label="Total Time"
                    value={String(targetDuration)}
                    options={DURATION_OPTIONS.map((d) => ({ label: d.label, value: String(d.value) }))}
                    onChange={(v) => handleDurationChange(Number(v))}
                  />
                  <div className="rounded-xl bg-[#0e0f15] border border-white/15 px-3 py-2 flex flex-col gap-0.5">
                    <span className="text-[10px] font-medium text-zinc-400">Target Beats</span>
                    <input
                      type="number"
                      min={1}
                      max={84}
                      value={targetBeats}
                      onChange={(e) => setTargetBeats(Math.max(1, Math.min(84, Number(e.target.value) || 1)))}
                      className="w-full bg-transparent text-xs font-bold font-mono tabular-nums text-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 4. GLOBAL VOCAL BLUEPRINT */}
          {showSection('vocal') && (
            <section className="rounded-2xl border border-emerald-500/45 bg-[#091612] p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-400">
                  <span className="material-symbols-outlined text-[18px]">mic</span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider">
                    Global Vocal Blueprint
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setVocalEnabled((v) => !v)}
                  className={`w-9 h-5 rounded-full relative transition-colors cursor-pointer ${
                    vocalEnabled ? 'bg-emerald-500' : 'bg-white/15'
                  }`}
                  aria-label="Toggle global vocal blueprint"
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                      vocalEnabled ? 'left-4' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className={`flex flex-col gap-2.5 transition-opacity ${vocalEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'}`}>
                <DarkSelect
                  label="Vocal Gender"
                  value={vocalGender}
                  options={VOCAL_GENDERS}
                  onChange={(v) => setVocalGender(v as VocalGender)}
                  borderClass="border-emerald-500/25"
                />
                <DarkSelect
                  label="Narrator Persona"
                  value={narratorPersona}
                  options={CONVERSATIONAL_VOICES.map((v) => v.name)}
                  onChange={setNarratorPersona}
                  borderClass="border-emerald-500/25"
                />
                <DarkSelect
                  label="Voice Tone"
                  value={voiceTone}
                  options={VOICE_TONES}
                  onChange={setVoiceTone}
                  borderClass="border-emerald-500/25"
                />
                <button
                  type="button"
                  onClick={handleSyncVocalToAll}
                  className="w-full py-2.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/45 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">sync</span>
                  <span>Sync Vocal To All Beats</span>
                </button>
              </div>
            </section>
          )}

          {/* 5. IMPACT TYPOGRAPHY */}
          {showSection('type') && (
            <section className="rounded-2xl border border-[#5b52ff]/50 bg-[#0f1022] p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#9a93ff]">
                  <span className="text-sm font-black">Aa</span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider">Impact Typography</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTypographyEnabled((v) => !v)}
                  className={`w-9 h-5 rounded-full relative transition-colors cursor-pointer ${
                    typographyEnabled ? 'bg-[#635bff]' : 'bg-white/15'
                  }`}
                  aria-label="Toggle impact typography"
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                      typographyEnabled ? 'left-4' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              <p className="text-[10px] text-zinc-400 leading-relaxed">
                On-screen captions are integrated and baked directly onto the visual screen during generation.
              </p>

              <div className={`flex flex-col gap-2.5 transition-opacity ${typographyEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'}`}>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'mrbeast', label: 'MRBEAST POP', icon: 'bolt' },
                      { id: 'bold_impact', label: 'BOLD IMPACT', icon: 'format_bold' },
                      { id: 'neon_vibe', label: 'NEON GLOW', icon: 'vibration' },
                      { id: 'minimalist', label: 'MINIMALIST', icon: 'minimize' },
                    ] as const
                  ).map((p) => {
                    const active = typographyPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setTypographyPreset(p.id)}
                        className={`py-2.5 px-2 rounded-xl border text-[10px] font-extrabold uppercase tracking-wide flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#635bff] border-[#8b84ff] text-white'
                            : 'bg-[#171828] border-white/10 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]">{p.icon}</span>
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-[1fr_92px] gap-2 items-stretch">
                  <DarkSelect
                    label="Font Family"
                    value={typographyFont}
                    options={TYPOGRAPHY_FONTS}
                    onChange={setTypographyFont}
                  />
                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] font-bold uppercase text-zinc-400">Color</span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (TYPOGRAPHY_COLORS.indexOf(typographyColor) + 1) % TYPOGRAPHY_COLORS.length;
                        setTypographyColor(TYPOGRAPHY_COLORS[nextIdx]);
                      }}
                      className="flex-1 rounded-xl border border-white/25 cursor-pointer transition-transform active:scale-95"
                      style={{ backgroundColor: typographyColor }}
                      title="Click to cycle caption ink color"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePopulateOnScreenText}
                  className="w-full py-2.5 rounded-xl bg-[#19183b] hover:bg-[#232252] border border-[#5b52ff]/50 text-[10px] font-extrabold uppercase tracking-wider text-[#b9b4ff] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">auto_fix_high</span>
                  <span>Populate On-Screen Text</span>
                </button>
              </div>
            </section>
          )}

          {/* 6. TIMELAPSE DYNAMIC MODE */}
          {showSection('timelapse') && (
            <section className="rounded-2xl border border-amber-500/45 bg-[#161209] p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-400">
                  <span className="material-symbols-outlined text-[18px]">timelapse</span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider">
                    Timelapse Dynamic Mode
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-black/50 border border-white/10 text-[9px] font-mono font-bold uppercase text-zinc-300">
                  {timelapseEnabled ? 'ON' : 'OFF'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTimelapseEnabled((v) => !v)}
                    className={`w-9 h-5 rounded-full relative transition-colors cursor-pointer ${
                      timelapseEnabled ? 'bg-amber-500' : 'bg-white/20'
                    }`}
                    aria-label="Toggle Timelapse HUD"
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                        timelapseEnabled ? 'left-4' : 'left-0.5'
                      }`}
                    />
                  </button>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-200">Enable HUD</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setTimelapseSceneId(null);
                    setTimelapseModalOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-[10px] font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]">tune</span>
                  <span>Tune HUD</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'year', label: 'YEAR SHIFT' },
                    { id: 'day', label: 'DAYS COUNTER' },
                    { id: 'clock', label: '24H CLOCK' },
                    { id: 'progress', label: 'PROGRESS %' },
                  ] as const
                ).map((mode) => {
                  const active = timelapseType === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        setTimelapseType(mode.id);
                        setTimelapseEnabled(true);
                        if (mode.id === 'year') setTimelapseCounter('1000 BC');
                        else if (mode.id === 'day') setTimelapseCounter('Day 1');
                        else if (mode.id === 'clock') setTimelapseCounter('06:00');
                        else setTimelapseCounter('0%');
                      }}
                      className={`py-2 rounded-lg border text-[10px] font-extrabold uppercase tracking-wide transition-colors cursor-pointer ${
                        active && timelapseEnabled
                          ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                          : 'bg-[#1c1810] border-white/10 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-zinc-400">Initial Counter Value:</span>
                  <span className="font-mono font-bold text-amber-300">{timelapseCounter}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={timelapseCounter}
                    onChange={(e) => setTimelapseCounter(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0d0b07] border border-amber-500/30 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={handleSyncTimelapseAll}
                    className="px-3 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-[10px] font-extrabold uppercase text-amber-200 cursor-pointer shrink-0"
                  >
                    Sync All
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* 7. AUDIO & SOUNDTRACK */}
          {showSection('audio') && (
            <section className="rounded-2xl border border-white/10 bg-[#0e0f17] p-3.5 flex flex-col gap-3">
              <span className="text-xs font-bold text-zinc-200">Audio &amp; Soundtrack</span>

              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Music Studio</span>
                <div className="flex items-center gap-1.5">
                  {onGenerateMusic && (
                    <button
                      type="button"
                      disabled={isGeneratingMusic}
                      onClick={() => onGenerateMusic(`${videoCategory} ${categoryPreset} score`, trackFilter !== 'vocal')}
                      className="w-7 h-7 rounded-full bg-[#1b1c2e] hover:bg-[#635bff]/30 text-[#9c96ff] flex items-center justify-center cursor-pointer"
                      title="Synthesize Studio Score"
                    >
                      <span className={`material-symbols-outlined text-[16px] ${isGeneratingMusic ? 'animate-spin' : ''}`}>
                        auto_awesome
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectMusic?.(selectedMusicId ? null : musicTracks[0]?.id || null)}
                    className="w-7 h-7 rounded-full bg-[#1b1c2e] hover:bg-white/15 text-zinc-200 flex items-center justify-center cursor-pointer"
                    title="Toggle Active Soundtrack"
                  >
                    <span className="material-symbols-outlined text-[16px]">equalizer</span>
                  </button>
                  {onUploadMusic && (
                    <button
                      type="button"
                      onClick={onUploadMusic}
                      className="w-7 h-7 rounded-full bg-[#1b1c2e] hover:bg-white/15 text-zinc-200 flex items-center justify-center cursor-pointer"
                      title="Import Audio Track"
                    >
                      <span className="material-symbols-outlined text-[16px]">upload</span>
                    </button>
                  )}
                </div>
              </div>

              <label className="p-3 rounded-xl bg-[#13141e] border border-white/10 flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoMusicGen}
                  onChange={(e) => setAutoMusicGen(e.target.checked)}
                  className="w-4 h-4 accent-[#635bff] rounded"
                />
                <div className="flex flex-col">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-white">
                    Check For Music Generation
                  </span>
                  <span className="text-[9px] uppercase tracking-wider text-zinc-400">
                    Automatic Score Synthesis
                  </span>
                </div>
              </label>

              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-semibold text-zinc-400">Filter Tracks</span>
                <div className="grid grid-cols-3 p-1 rounded-xl bg-[#0a0b10] border border-white/10">
                  {(
                    [
                      { id: 'all', label: 'ALL' },
                      { id: 'instr', label: 'INSTR.' },
                      { id: 'vocal', label: 'VOCAL' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTrackFilter(f.id)}
                      className={`py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                        trackFilter === f.id ? 'bg-[#635bff] text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {filteredTracks.length > 0 && (
                  <div className="flex flex-col gap-1.5 mt-1">
                    {filteredTracks.map((track) => {
                      const active = selectedMusicId === track.id;
                      return (
                        <div
                          key={track.id}
                          onClick={() => onSelectMusic?.(active ? null : track.id)}
                          className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#1a183b] border-[#635bff]/60 text-white'
                              : 'bg-[#12131d] border-white/10 text-zinc-300 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePlayTrack(track);
                              }}
                              className="w-6 h-6 rounded-md bg-white/10 hover:bg-[#635bff]/40 flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]">
                                {playingTrackId === track.id ? 'stop' : 'play_arrow'}
                              </span>
                            </button>
                            <span className="text-[11px] font-semibold truncate">{track.name}</span>
                          </div>
                          {active && <span className="material-symbols-outlined text-[14px] text-[#8d85ff]">check</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Sidebar Footer CTAs */}
        <div className="p-3.5 border-t border-white/10 bg-[#090a0f] flex flex-col gap-2 shrink-0">
          <DarkSelect
            label="Local Director / Agent"
            value={agentDirector}
            options={[
              { label: 'Offline Local Director (Zero Keys)', value: 'offline-engine' },
              { label: 'Local Ollama Model (Zero Keys)', value: 'ollama-local' },
              { label: 'Claude Code (MCP Handoff)', value: 'claude' },
              { label: 'Antigravity Agent (MCP Handoff)', value: 'antigravity' },
              { label: 'OpenAI Codex (MCP Handoff)', value: 'codex' },
              { label: 'Grok (MCP Handoff)', value: 'grok' },
            ]}
            onChange={(v) => setAgentDirector(v as typeof agentDirector)}
            borderClass="border-[#5b52ff]/35"
          />

          <button
            type="button"
            disabled={isPlanning}
            onClick={handleOrchestrateBlueprint}
            className="w-full py-3 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-[#090a0f] text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer"
          >
            <span className={`material-symbols-outlined text-[17px] ${isPlanning ? 'animate-spin' : ''}`}>
              {isPlanning ? 'sync' : 'auto_fix_high'}
            </span>
            <span>{isPlanning ? 'Orchestrating...' : 'Orchestrate Blueprint'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBlueprintModal(true)}
            className="w-full py-2.5 rounded-xl bg-[#161720] hover:bg-[#1e202c] border border-white/10 text-[11px] font-bold uppercase tracking-wider text-zinc-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-[#8d85ff]">visibility</span>
            <span>Inspect Scene Details ({scenes.length})</span>
          </button>

          <button
            type="button"
            disabled={scenes.length === 0}
            onClick={handlePushToTimeline}
            className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">playlist_add_check</span>
            <span>Push to Timeline</span>
          </button>
        </div>
      </aside>

      {/* RIGHT WORKSPACE: STORYBOARD CANVAS */}
      <main className="flex-1 min-w-0 flex flex-col bg-[#040406] overflow-hidden">
        {/* Storyboard Canvas Header Bar */}
        <header className="px-6 py-4 border-b border-white/10 bg-[#07070b] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-black italic uppercase tracking-tight text-white">
              Storyboard Canvas
            </h1>

            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#11121a] hover:bg-[#191b26] border border-white/10 text-[11px] font-bold text-zinc-200 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px] text-[#7c74ff]">
                {allSelected ? 'check_box' : 'check_box_outline_blank'}
              </span>
              <span className="uppercase">{allSelected ? 'Deselect All' : 'Select All'}</span>
              <span className="text-zinc-500">|</span>
              <span className="text-zinc-400 font-mono tabular-nums">
                {selectedScenes.length} / {scenes.length} Selected
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowBlueprintModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#131326] hover:bg-[#1c1b3a] border border-[#5b52ff]/45 text-[11px] font-bold uppercase tracking-wide text-[#aba6ff] transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">visibility</span>
              <span>Scene Details</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Batch Controls Pill Container */}
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-full bg-[#0f101d] border border-[#5b52ff]/35">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#9c96ff] pl-1">
                <span className="material-symbols-outlined text-[14px]">auto_fix_high</span>
                Batch:
              </span>

              <button
                type="button"
                disabled={selectedScenes.length === 0}
                onClick={handleBatchReplaceFootage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#635bff] hover:bg-[#534be6] disabled:opacity-40 text-[10px] font-extrabold uppercase text-white transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px]">photo_library</span>
                <span>Replace Footage ({selectedScenes.length})</span>
              </button>

              <div className="inline-flex items-center rounded-full bg-black/60 border border-white/10 p-0.5">
                <button
                  type="button"
                  onClick={() => handleBatchSetMode('video')}
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase text-zinc-200 hover:bg-white/10 cursor-pointer"
                >
                  VID
                </button>
                <button
                  type="button"
                  onClick={() => handleBatchSetMode('still')}
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  STILL
                </button>
              </div>

              <button
                type="button"
                disabled={selectedScenes.length === 0}
                onClick={handleBatchDeleteSelected}
                className="w-7 h-7 rounded-full hover:bg-red-500/20 text-zinc-400 hover:text-red-300 disabled:opacity-30 flex items-center justify-center transition-colors cursor-pointer"
                title="Remove selected beats"
              >
                <span className="material-symbols-outlined text-[16px]">backspace</span>
              </button>
            </div>

            {/* Agent Connectors & MCP Hub */}
            {onOpenAgentHub && (
              <button
                type="button"
                onClick={onOpenAgentHub}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-400/45 text-[11px] font-extrabold uppercase tracking-wider text-indigo-200 transition-colors cursor-pointer"
                title="Connect Claude Code, Antigravity, Codex & Grok via MCP"
              >
                <span className="material-symbols-outlined text-[16px]">hub</span>
                <span>Agents & MCP</span>
              </button>
            )}

            {/* Google Flow Direct Action */}
            <a
              href={FLOW_TOOL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/45 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200 transition-colors cursor-pointer"
              title="Open Google Flow Tool"
            >
              <span className="material-symbols-outlined text-[16px]">movie_filter</span>
              <span>Google Flow</span>
            </a>

            {/* Produce Selected Primary CTA */}
            <button
              type="button"
              disabled={selectedScenes.length === 0 || isBatchProducing}
              onClick={handleProduceSelected}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#635bff] hover:bg-[#544ce6] disabled:opacity-40 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-indigo-950/60 transition-all cursor-pointer"
            >
              <span className={`material-symbols-outlined text-[17px] ${isBatchProducing ? 'animate-spin' : ''}`}>
                {isBatchProducing ? 'sync' : sceneEngine === 'google_flow' ? 'movie_filter' : 'rocket_launch'}
              </span>
              <span>
                {isBatchProducing
                  ? 'Producing...'
                  : sceneEngine === 'google_flow'
                    ? `Generate in Google Flow (${selectedScenes.length})`
                    : `Produce Selected (${selectedScenes.length})`}
              </span>
            </button>
          </div>
        </header>

        {/* Status Toast Strip inside Canvas */}
        {statusBanner && (
          <div className="px-6 py-2 bg-[#13142a] border-b border-[#5b52ff]/30 text-xs text-[#bab5ff] flex items-center gap-2 shrink-0">
            <span className="material-symbols-outlined text-[16px]">info</span>
            <span>{statusBanner}</span>
          </div>
        )}

        {/* Inline MCP Handoff Banner when an external provider secret isn't set on server */}
        {mcpHandoffNotice && (
          <div className="px-6 py-3 bg-[#10131e] border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex flex-col gap-0.5 max-w-2xl">
              <span className="text-xs font-semibold text-amber-300">
                Run in {mcpHandoffNotice.providerName} via VidCine MCP Connector
              </span>
              <span className="text-[11px] text-zinc-400 line-clamp-2 font-mono">
                {mcpHandoffNotice.prompt}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(mcpHandoffNotice.prompt).catch(() => {});
                  setCopiedHandoff(true);
                  window.setTimeout(() => setCopiedHandoff(false), 2000);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-200 cursor-pointer"
              >
                {copiedHandoff ? 'Copied Prompt' : 'Copy MCP Prompt'}
              </button>
              {onOpenAgentHub && (
                <button
                  type="button"
                  onClick={onOpenAgentHub}
                  className="px-3 py-1.5 rounded-lg bg-[#635bff] hover:bg-[#534be6] text-xs font-semibold text-white cursor-pointer"
                >
                  Open Agent Connectors
                </button>
              )}
              <button
                type="button"
                onClick={() => setMcpHandoffNotice(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Dismiss handoff notice"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          </div>
        )}

        {/* Storyboard Cards Grid */}
        <div className="flex-1 overflow-y-auto dark-scrollbar p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 max-w-[1440px]">
            {scenes.map((scene) => {
              const isSelected = scene.selected !== false;
              const isEditing = editingSceneId === scene.id;
              const isProducing = producingId === scene.id || scene.status === 'generating';

              return (
                <div
                  key={scene.id}
                  className={`rounded-3xl border p-4 flex flex-col gap-3.5 transition-all bg-[#090a10] ${
                    isSelected
                      ? 'border-[#635bff]/70 shadow-[0_0_24px_rgba(99,91,255,0.12)]'
                      : 'border-white/10 hover:border-white/20'
                  }`}
                >
                  {/* Card Top Pills Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          setScenes((prev) =>
                            prev.map((s) => (s.id === scene.id ? { ...s, selected: !isSelected } : s)),
                          )
                        }
                        className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                          isSelected ? 'bg-[#635bff] text-white' : 'bg-white/10 text-transparent border border-white/20'
                        }`}
                        aria-label="Toggle beat selection"
                      >
                        <span className="material-symbols-outlined text-[14px]">check</span>
                      </button>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-[10px] font-extrabold uppercase text-emerald-300 max-w-[140px] truncate">
                        <span className="material-symbols-outlined text-[13px]">landscape</span>
                        <span className="truncate">{scene.location || 'SET LOCATION'}</span>
                      </span>

                      {typographyEnabled && scene.onScreenText && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#181736] border border-[#5b52ff]/40 text-[10px] font-bold uppercase text-[#aba6ff]">
                          <span>Aa</span>
                          <span>Text Baked</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleGalleryImportSingle(scene.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#15162a] hover:bg-[#222342] border border-[#5b52ff]/40 text-[10px] font-bold uppercase text-[#aba6ff] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[13px]">add_photo_alternate</span>
                      <span>+ Footage</span>
                    </button>
                  </div>

                  {/* Dark 16:9 Preview Monitor */}
                  <div className="relative aspect-video rounded-2xl bg-black border border-white/[0.06] overflow-hidden flex items-center justify-center">
                    {scene.imageSrc ? (
                      scene.videoResult?.type === 'video' ? (
                        <video
                          src={scene.imageSrc}
                          muted
                          loop
                          autoPlay
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={scene.imageSrc}
                          alt={scene.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-zinc-700">
                        <span className={`material-symbols-outlined text-[28px] ${isProducing ? 'animate-spin text-[#7c74ff]' : ''}`}>
                          {isProducing ? 'progress_activity' : 'movie'}
                        </span>
                        {isProducing && <span className="text-[10px] text-[#aba6ff] font-mono">RENDERING...</span>}
                      </div>
                    )}

                    {scene.timelapseEnabled && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 border border-amber-400/40 font-mono text-[10px] font-bold text-amber-300">
                        {scene.timelapseText || 'TIMELAPSE'}
                      </span>
                    )}

                    {/* Auto-Generated Voiceover Subtitle Preview Overlay */}
                    {typographyEnabled && scene.voiceover && (() => {
                      const previewCues = buildTimedSubtitleCues(scene.voiceover, scene.duration || 6, typographyPreset);
                      const firstCue = previewCues[0]?.text;
                      if (!firstCue) return null;
                      const previewStyleClass =
                        typographyPreset === 'mrbeast'
                          ? 'font-black uppercase tracking-tight'
                          : typographyPreset === 'neon_vibe'
                            ? 'font-extrabold uppercase tracking-wide'
                            : typographyPreset === 'bold_impact'
                              ? 'font-extrabold uppercase bg-black/80 border border-white/15 px-2.5 py-0.5 rounded-md'
                              : typographyPreset === 'minimalist'
                                ? 'font-medium bg-black/55 backdrop-blur-sm px-3 py-0.5 rounded-full'
                                : 'font-semibold bg-black/70 px-2.5 py-0.5 rounded-md';
                      return (
                        <div className="pointer-events-none absolute left-3 right-3 bottom-10 flex justify-center">
                          <span
                            className={`max-w-[92%] text-center text-[11px] leading-snug line-clamp-2 ${previewStyleClass}`}
                            style={{
                              fontFamily: typographyFont,
                              color: typographyPreset === 'mrbeast' ? '#fde047' : typographyColor,
                              ...(typographyPreset === 'mrbeast'
                                ? { textShadow: '0 2px 0 #000, 1px 0 0 #000, -1px 0 0 #000, 0 3px 8px rgba(0,0,0,0.9)' }
                                : typographyPreset === 'neon_vibe'
                                  ? { textShadow: `0 0 10px ${typographyColor}, 0 1px 3px rgba(0,0,0,0.9)` }
                                  : {}),
                            }}
                          >
                            {firstCue}
                          </span>
                        </div>
                      );
                    })()}

                    <div className="absolute bottom-2 right-2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingSceneId(isEditing ? null : scene.id)}
                        className="px-2 py-1 rounded-lg bg-black/75 hover:bg-white/15 border border-white/15 text-[10px] font-bold text-zinc-200 flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[13px]">edit</span>
                        <span>{isEditing ? 'Done' : 'Edit'}</span>
                      </button>
                      <a
                        href={FLOW_TOOL_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded-lg bg-emerald-700/90 hover:bg-emerald-600 border border-emerald-400/40 text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer"
                        title="Open Google Flow Tool"
                      >
                        <span className="material-symbols-outlined text-[13px]">movie_filter</span>
                        <span>Google Flow</span>
                      </a>
                      <button
                        type="button"
                        disabled={isProducing || isBatchProducing}
                        onClick={() => produceSingleScene(scene)}
                        className="px-2 py-1 rounded-lg bg-[#635bff]/90 hover:bg-[#635bff] text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[13px]">play_arrow</span>
                        <span>Render</span>
                      </button>
                    </div>
                  </div>

                  {/* Add Footage From Gallery Full Bar */}
                  <button
                    type="button"
                    onClick={() => handleGalleryImportSingle(scene.id)}
                    className="w-full py-2.5 rounded-xl bg-[#13141c] hover:bg-[#1a1c27] border border-white/10 text-[11px] font-bold uppercase tracking-wider text-zinc-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px] text-[#8d85ff]">photo_library</span>
                    <span>Add Footage From Gallery</span>
                  </button>

                  {/* Optional Expandable Inline Editor */}
                  {isEditing && (
                    <div className="p-3 rounded-xl bg-[#11121c] border border-white/10 flex flex-col gap-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={scene.title}
                          onChange={(e) =>
                            setScenes((prev) =>
                              prev.map((s) => (s.id === scene.id ? { ...s, title: e.target.value } : s)),
                            )
                          }
                          placeholder="Beat Title"
                          className="px-2.5 py-1.5 rounded-lg bg-[#090a10] border border-white/10 text-xs text-white focus:outline-none"
                        />
                        <input
                          type="text"
                          value={scene.location || ''}
                          onChange={(e) =>
                            setScenes((prev) =>
                              prev.map((s) => (s.id === scene.id ? { ...s, location: e.target.value } : s)),
                            )
                          }
                          placeholder="Location"
                          className="px-2.5 py-1.5 rounded-lg bg-[#090a10] border border-white/10 text-xs text-white focus:outline-none"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={scene.prompt}
                        onChange={(e) =>
                          setScenes((prev) =>
                            prev.map((s) => (s.id === scene.id ? { ...s, prompt: e.target.value } : s)),
                          )
                        }
                        placeholder="Visual prompt..."
                        className="w-full p-2 rounded-lg bg-[#090a10] border border-white/10 text-xs text-zinc-200 resize-none focus:outline-none"
                      />
                      <input
                        type="text"
                        value={scene.voiceover || ''}
                        onChange={(e) =>
                          setScenes((prev) =>
                            prev.map((s) => (s.id === scene.id ? { ...s, voiceover: e.target.value } : s)),
                          )
                        }
                        placeholder="Voiceover narration..."
                        className="px-2.5 py-1.5 rounded-lg bg-[#090a10] border border-white/10 text-xs text-zinc-200 focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={scene.onScreenText || ''}
                          onChange={(e) =>
                            setScenes((prev) =>
                              prev.map((s) => (s.id === scene.id ? { ...s, onScreenText: e.target.value } : s)),
                            )
                          }
                          placeholder="On-screen baked text..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#090a10] border border-white/10 text-xs text-zinc-200 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setTimelapseSceneId(scene.id);
                            setTimelapseModalOpen(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-[10px] font-bold text-amber-300 cursor-pointer"
                        >
                          HUD
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Card Footer Metadata */}
                  <div className="flex flex-col gap-1.5 pt-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold uppercase tracking-tight text-white truncate">
                        {scene.title}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#7c74ff] tabular-nums shrink-0">
                        {scene.duration}s
                      </span>
                    </div>

                    <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500 truncate">
                      {(scene.generationPreference || 'video').toUpperCase()} • {scene.visualStyle || stylePreset}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[10px] font-bold uppercase">
                      <span className="inline-flex items-center gap-1 text-emerald-400 truncate max-w-[160px]">
                        <span className="material-symbols-outlined text-[14px]">landscape</span>
                        <span className="truncate">{scene.location || 'SET LOCATION'}</span>
                      </span>
                      {scene.onScreenText && (
                        <span className="inline-flex items-center gap-1 text-[#7c74ff] truncate max-w-[160px]">
                          <span>Aa</span>
                          <span className="truncate">{scene.onScreenText}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Dashed ADD SCENE BEAT Card */}
            <button
              type="button"
              onClick={handleAddSceneBeat}
              className="rounded-3xl border-2 border-dashed border-white/10 hover:border-[#635bff]/50 bg-[#07070c] hover:bg-[#0d0d18] min-h-[340px] flex flex-col items-center justify-center gap-3.5 transition-all cursor-pointer group"
            >
              <div className="w-12 h-12 rounded-full bg-[#141428] group-hover:bg-[#635bff]/25 border border-[#5b52ff]/35 flex items-center justify-center text-[#8d85ff] transition-colors">
                <span className="material-symbols-outlined text-[24px]">add_circle</span>
              </div>
              <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-zinc-500 group-hover:text-zinc-300">
                Add Scene Beat
              </span>
            </button>
          </div>
        </div>
      </main>

      {/* Modals */}
      <TimelapseModal
        isOpen={timelapseModalOpen}
        onClose={() => setTimelapseModalOpen(false)}
        enabled={activeModalTimelapseScene ? Boolean(activeModalTimelapseScene.timelapseEnabled) : timelapseEnabled}
        type={
          (activeModalTimelapseScene?.timelapseType as TimelapseType) ||
          (timelapseType === 'none' ? 'year' : timelapseType)
        }
        text={activeModalTimelapseScene?.timelapseText || timelapseCounter}
        onSave={(enabled, type, text) => {
          if (timelapseSceneId) {
            setScenes((prev) =>
              prev.map((s) =>
                s.id === timelapseSceneId
                  ? { ...s, timelapseEnabled: enabled, timelapseType: type, timelapseText: text }
                  : s,
              ),
            );
          } else {
            setTimelapseEnabled(enabled);
            setTimelapseType(type);
            setTimelapseCounter(text);
          }
        }}
      />

      <SceneDetailsModal
        isOpen={showBlueprintModal}
        onClose={() => setShowBlueprintModal(false)}
        scenes={scenes}
        defaultStylePreset={stylePreset}
        onProduceScene={(id) => {
          const found = scenes.find((s) => s.id === id);
          if (found) {
            if (sceneEngine === 'google_flow') {
              const idx = scenes.findIndex((s) => s.id === id);
              handleOpenGoogleFlow(scenes, Math.max(0, idx));
            } else {
              produceSingleScene(found);
            }
          }
          setShowBlueprintModal(false);
        }}
        onOpenGoogleFlow={(id) => {
          const idx = scenes.findIndex((s) => s.id === id);
          setShowBlueprintModal(false);
          handleOpenGoogleFlow(scenes, Math.max(0, idx));
        }}
      />

      <GoogleFlowModal
        isOpen={googleFlowModalState.open}
        onClose={() => setGoogleFlowModalState((prev) => ({ ...prev, open: false }))}
        scenes={googleFlowModalState.scenes}
        initialIndex={googleFlowModalState.initialIndex}
        aspectRatio={aspectRatio}
        stylePreset={stylePreset}
        characters={characters}
        onAttachMedia={handleAttachGoogleFlowMedia}
      />
    </div>
  );
};
