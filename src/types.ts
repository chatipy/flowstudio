export type CreationMode = 't2v' | 'i2v' | 'v2v';
export type StudioMode =
  | 'replicate'
  | 'upload'
  | 'script'
  | 'record'
  | 'show'
  | 'characters'
  | 'voiceover'
  | 'stock'
  | 'series'
  | 'hooks'
  | 'broll'
  | 'transform'
  | 'filters'
  | 'transitions'
  | 'avatar'
  | 'agent'
  | 'captions'
  | 'music'
  | 'templates'
  | 'viral'
  | 'storyboard';
export type TransitionType =
  | 'none'
  | 'fade'
  | 'dissolve'
  | 'dip_black'
  | 'light_leak'
  | 'whip_pan'
  | 'zoom_morph'
  | 'luma_flash'
  | 'wipeleft'
  | 'wiperight'
  | 'wipeup'
  | 'wipedown'
  | 'vertopen'
  | 'vertclose'
  | 'horzopen'
  | 'horzclose'
  | 'circleopen'
  | 'rectopen'
  | 'pixelize'
  | 'radial';
export type VfxType =
  | 'none'
  | 'noir'
  | 'sepia'
  | 'vivid'
  | 'vintage'
  | 'grain'
  | 'bloom'
  | 'cyberpunk'
  | 'vhs'
  | 'dynamic'
  | 'paparazzi'
  | 'neon_city'
  | 'storm'
  | 'fire_action'
  | 'explosion'
  | 'liquid_melt'
  | 'grayscale'
  | 'contrast'
  | 'blur'
  | 'cool'
  | 'thermal'
  | 'glitch_pulse'
  | 'dream_haze'
  | 'tv_noise'
  | 'scanlines'
  | 'shutter_flash'
  | 'paparazzi_burst'
  | 'film_burn'
  | 'leak_hit'
  | 'glitch_hit';
export type AspectRatioType = '16:9' | '9:16' | '1:1' | '4:5';
export type CaptionDisplayModeType = 'all' | 'word' | 'line';
export type SplitStrategy = 'none' | 'sentences' | 'duration' | 'count';
export type MediaAssetMode = 'stills' | 'motion' | 'video';
export type OverlayPreset = 'none' | 'mrbeast' | 'bold_impact' | 'minimalist' | 'neon_vibe';
export type MoodType =
  | 'Cinematic'
  | 'Intense Action'
  | 'Moody Thriller'
  | 'Vibrant Travel'
  | 'Vintage Nostalgia'
  | 'Dreamy Ethereal';
export type TimelapseType = 'none' | 'year' | 'day' | 'clock' | 'progress' | 'custom';
export type CharacterConsistencyMode = 'none' | 'primary' | 'secondary' | 'both';
export type VocalGender = 'Male' | 'Female' | 'Boy' | 'Girl' | 'Child' | 'Kid';
export type KineticEntranceType =
  | 'slide-up'
  | 'zoom'
  | 'bounce'
  | 'tracking-expand'
  | 'mask-reveal'
  | 'blur-focus'
  | 'flicker'
  | 'fade'
  | 'none';
export type KineticExitType =
  | 'slide-down'
  | 'slide-up-out'
  | 'zoom-out'
  | 'blur-dissolve'
  | 'mask-collapse'
  | 'tracking-collapse'
  | 'fade-out'
  | 'none';

export interface Character {
  id: string;
  name: string;
  mediaId: string;
  base64: string;
  mimeType: string;
  imageUrl?: string;
  appearanceNotes?: string;
  type: 'image' | 'video';
  traits: string[];
  voiceId?: string;
  role?: 'primary' | 'secondary' | 'supporting';
}

export interface ScriptScene {
  id: string;
  title: string;
  prompt: string;
  location?: string;
  environmentVariant?: string;
  decoupleEnvironment?: boolean;
  characterId?: string;
  secondaryCharacterId?: string;
  characterConsistencyMode?: CharacterConsistencyMode;
  chainFromPreviousEndFrame?: boolean;
  visualStyle?: string;
  stickmanVariant?: string;
  voiceover?: string;
  vocalEnabled?: boolean;
  voiceGender?: VocalGender;
  voiceTone?: string;
  voicePersona?: string;
  duration: number;
  status: 'idle' | 'generating' | 'done' | 'animating';
  imageResult?: { base64: string; mediaId: string; mimeType: string };
  videoResult?: HistoryItem;
  imageSrc?: string;
  cameraAngle?: string;
  focalLength?: string;
  lighting?: string;
  movement?: string;
  colorGrade?: string;
  notes?: string;
  captionText?: string;
  onScreenText?: string;
  timelapseEnabled?: boolean;
  timelapseType?: TimelapseType;
  timelapseText?: string;
  soundmood?: string;
  selected?: boolean;
  generationPreference?: 'video' | 'animate' | 'still';
}

export interface AdScene extends ScriptScene {
  productFocus?: string;
  hookType?: 'problem' | 'curiosity' | 'visual' | 'benefit';
  ctaText?: string;
}

export interface RecipeScene extends ScriptScene {
  ingredients?: string[];
  cookingStep?: string;
  sensoryFocus?: 'texture' | 'heat' | 'pacing' | 'color';
}

export interface BuildScene extends ScriptScene {
  materials?: string[];
  buildStep?: string;
  toolFocus?: 'macro-detail' | 'wide-action' | 'process-flow' | 'reveal';
  stage?: string;
}

export type DiyScene = BuildScene;

export interface TravelScene extends ScriptScene {
  location?: string;
  pacing?: 'calm' | 'dynamic' | 'cinematic' | 'vlog';
}

export interface VideoProject {
  title: string;
  soundtrack: string;
  accentFont: string;
  stylePreset: string;
  aspectRatio: AspectRatioType;
  targetPlatform: string;
  uploadedVideoUrl?: string;
  isUploadedVideoProject: boolean;
  autoSyncDurations: boolean;
  globalVfx: VfxType;
  globalTransition: TransitionType;
  globalTransitionDuration: number;
  autoTransitionSfx: boolean;
  slides: Slide[];
  avatarEnabled?: boolean;
  avatarImage?: string;
  mood: MoodType;
  productionModel: string;
  showFilmGrain: boolean;
  showLetterbox: boolean;
  globalVocalEnabled?: boolean;
  visualMarkerIntensity?: number;
  subtitleSettings: SubtitleSettings;
  characterConsistencyMode?: CharacterConsistencyMode;
  primaryCharacterId?: string;
  secondaryCharacterId?: string;
  chainFromPreviousEndFrame?: boolean;
  decoupleEnvironment?: boolean;
  locationVariety?: 'dynamic' | 'high' | 'controlled';
  export4KUpscale?: boolean;
  exportedMasterVideo?: {
    base64: string;
    mediaId?: string;
    mimeType: string;
    timestamp: number;
    fingerprint?: string;
  };
}

export interface Slide {
  id: string;
  title: string;
  mediaId?: string;
  imageSrc?: string;
  imageKeyword?: string;
  imagePrompt?: string;
  videoPrompt?: string;
  location?: string;
  environmentVariant?: string;
  decoupleEnvironment?: boolean;
  imageAnimation?: 'ken-burns' | 'none' | 'zoom-slow' | 'pan-left' | 'pan-right' | 'tilt-up';
  duration: number;
  voiceover: string;
  vocalEnabled?: boolean;
  voiceGender?: VocalGender;
  voiceTone?: string;
  voicePersona?: string;
  voiceId?: string;
  subtitle: string;
  filter: VfxType;
  vfxEffect?: VfxType;
  vfxTriggerTime?: number;
  transition: TransitionType;
  transitionDuration: number;
  sfx: string;
  sfxTriggerTime: number;
  customSfxUrl?: string;
  sfxPrompt?: string;
  onScreenText?: string;
  onScreenTextStyle?: string;
  onScreenTextStart?: number;
  onScreenTextEnd?: number;
  onScreenTextAnimation?: KineticEntranceType;
  onScreenTextExitAnimation?: KineticExitType;
  onScreenTextKineticDuration?: number;
  timelapseEnabled?: boolean;
  timelapseType?: TimelapseType;
  timelapseText?: string;
  accentColor?: string;
  noFootage?: boolean;
  hideTitle?: boolean;
  hideSubtitle?: boolean;
  hideOnScreenText?: boolean;
  mediaFitMode?: 'auto' | 'loop' | 'crop';
  positionX?: number;
  positionY?: number;
  scaleX?: number;
  scaleY?: number;
  cameraAngle?: string;
  notes?: string;
  generationPreference?: 'video' | 'animate' | 'still';
  characterId?: string;
  secondaryCharacterId?: string;
  characterConsistencyMode?: CharacterConsistencyMode;
  chainFromPreviousEndFrame?: boolean;
  visualStyle?: string;
  stickmanVariant?: string;
  lighting?: string;
  movement?: string;
  colorGrade?: string;
  focalLength?: string;
}

export interface VoiceSettings {
  provider: 'realistic' | 'draft' | 'gemini' | 'openai' | 'elevenlabs' | 'native' | 'clone';
  geminiVoice?: string;
  openaiVoice?: string;
  elevenlabsVoice?: string;
  clonedVoiceMediaId?: string;
  gender: 'male' | 'female' | 'ai';
  language: string;
  accent: string;
  rate: number;
  voiceId?: string;
  useGemini?: boolean;
}

export interface VoiceClip {
  id: string;
  text: string;
  provider: 'gemini' | 'openai' | 'elevenlabs' | 'native' | 'realistic' | 'draft';
  voiceName: string;
  audioUrl: string;
  duration: number;
  createdAt: number;
}

export interface HistoryItem {
  id: string;
  name: string;
  mediaId: string;
  base64: string;
  mimeType: string;
  type: 'image' | 'video' | 'audio';
  prompt: string;
  onScreenText?: string;
  mode: string;
  duration: number;
  timestamp: number;
}

export interface ViralScore {
  score: number;
  hook: number;
  pacing: number;
  retention: number;
  explanation: string;
}

export interface AudioReference {
  id: string;
  name: string;
  mediaId: string;
  base64: string;
  mimeType: string;
  toneDescription?: string;
  language: string;
  accent: string;
}

export interface RecordingOptions {
  aspectRatio: AspectRatioType;
  autoSplit: boolean;
  splitStrategy: SplitStrategy;
  splitDuration: number;
  splitCount: number;
  useRecordedVoice: boolean;
  useAISceneAnalysis: boolean;
  useAIStockEnrichment: boolean;
  teleprompterScript: string;
  duration: number;
}

export interface MusicTrack {
  id: string;
  name: string;
  artist: string;
  base64: string;
  mimeType: string;
  isInstrumental: boolean;
}

export interface SfxItem {
  id: string;
  name: string;
  base64: string;
  mimeType: string;
}

export interface SequenceItem {
  instanceId: string;
  trackId: number;
  type: 'video' | 'image' | 'audio' | 'text';
  startTime: number;
  duration: number;
  trimStart: number;
  trimEnd: number;
  name: string;
  mimeType: string;
  base64: string;
  prompt: string;
}

export interface TimelineTrack {
  id: number;
  name: string;
  type: 'video' | 'audio' | 'text';
  isVisible: boolean;
  isLocked: boolean;
  isMuted?: boolean;
}

export interface GlobalEffects {
  masterVfx: VfxType;
  ambientSfxId: string | null;
  ambientVolume: number;
}

export interface RetentionDip {
  id: string;
  startTime: number;
  duration: number;
  reason: string;
  suggestedPrompt: string;
  severity: 'low' | 'medium' | 'high';
  category: 'abstract' | 'contextual' | 'reaction' | 'texture';
}

export interface SubtitleSettings {
  enabled: boolean;
  fontFamily: string;
  fontSize: number;
  fontColor: string;
  alignment: 'left' | 'center' | 'right';
  verticalMargin: number;
  viralPreset: OverlayPreset;
}

export interface StockAsset {
  id: string;
  title: string;
  source: string;
  type: 'image' | 'video';
  thumbnail: string;
  previewUrl: string;
}

export interface MediaItem {
  mediaId: string;
  base64: string;
  mimeType: string;
  type: 'image' | 'video' | 'audio';
  name: string;
}

export interface TeleprompterSettings {
  script: string;
  speed: number;
  fontSize: number;
  opacity: number;
}

export interface LyricScene extends ScriptScene {
  lyrics: string;
  rhymeScheme?: string;
  vocalGender?: VocalGender;
  voicePersona?: string;
}
