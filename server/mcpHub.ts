import crypto from 'crypto';
import type { Request, Response, Router } from 'express';
import express from 'express';
import {
  cleanSubtitleText,
  generateLocalStoryboardBeats,
  generateWithLocalOllama,
  getLocalRuntimeConfig,
} from './localEngine';

export type AgentType = 'claude-code' | 'antigravity' | 'codex' | 'grok' | 'custom';
export type ConnectorScope = 'storyboard:read' | 'storyboard:write' | 'video:render';

export interface StoredConnectorToken {
  id: string;
  name: string;
  agentType: AgentType;
  prefix: string;
  tokenHash: string;
  scopes: ConnectorScope[];
  createdAt: number;
  lastUsedAt: number | null;
  revokedAt: number | null;
}

export interface PublicConnectorToken {
  id: string;
  name: string;
  agentType: AgentType;
  prefix: string;
  scopes: ConnectorScope[];
  createdAt: number;
  lastUsedAt: number | null;
  revokedAt: number | null;
}

export interface WorkspaceBeat {
  id: string;
  title: string;
  location?: string;
  prompt: string;
  voiceover: string;
  subtitle: string;
  onScreenText?: string;
  cameraAngle?: string;
  lighting?: string;
  duration: number;
  visualStyle?: string;
  status?: 'idle' | 'generating' | 'done' | 'animating';
  mediaId?: string;
  hasMedia?: boolean;
  hideSubtitle?: boolean;
}

export interface WorkspaceSubtitleSettings {
  enabled: boolean;
  fontFamily: string;
  fontSize: number;
  fontColor: string;
  alignment: 'left' | 'center' | 'right';
  verticalMargin: number;
  viralPreset: 'none' | 'mrbeast' | 'bold_impact' | 'minimalist' | 'neon_vibe';
}

export interface WorkspaceStoryboard {
  id: string;
  title: string;
  aspectRatio: '16:9' | '9:16' | '1:1' | '4:5';
  stylePreset: string;
  mood: string;
  subtitleSettings: WorkspaceSubtitleSettings;
  beats: WorkspaceBeat[];
  updatedAt: number;
  updatedBy: string;
}

export interface RenderJobRecord {
  jobId: string;
  storyboardId: string;
  beatIds: string[];
  requestedByAgent: string;
  tokenName: string;
  status: 'queued' | 'rendering' | 'completed' | 'failed';
  progress: number;
  completedCount: number;
  totalCount: number;
  subtitleOverlayEnabled: boolean;
  createdAt: number;
  updatedAt: number;
  summary?: string;
  error?: string;
}

export interface McpActivityEntry {
  id: string;
  timestamp: number;
  tokenId: string;
  tokenName: string;
  agentType: AgentType;
  method: string;
  toolName?: string;
  status: 'ok' | 'error' | 'denied';
  durationMs: number;
  summary: string;
}

const VALID_SCOPES: ConnectorScope[] = ['storyboard:read', 'storyboard:write', 'video:render'];
const VALID_AGENTS: AgentType[] = ['claude-code', 'antigravity', 'codex', 'grok', 'custom'];
const VALID_AR = ['16:9', '9:16', '1:1', '4:5'] as const;
const VALID_PRESETS = ['none', 'mrbeast', 'bold_impact', 'minimalist', 'neon_vibe'] as const;
const VALID_ALIGN = ['left', 'center', 'right'] as const;

const tokenStore = new Map<string, StoredConnectorToken>();
const storyboardStore = new Map<string, WorkspaceStoryboard>();
const renderJobStore = new Map<string, RenderJobRecord>();
const activityLog: McpActivityEntry[] = [];
const sseClients = new Set<Response>();

let activeStoryboardId = 'active_workspace';

const DEFAULT_SUBTITLE_SETTINGS: WorkspaceSubtitleSettings = {
  enabled: true,
  fontFamily: 'Plus Jakarta Sans',
  fontSize: 22,
  fontColor: '#ffffff',
  alignment: 'center',
  verticalMargin: 10,
  viralPreset: 'bold_impact',
};

function cleanSubtitle(voiceover?: string): string {
  if (!voiceover) return '';
  return voiceover
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clampDuration(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 6;
  return Math.max(2, Math.min(20, Math.round(n)));
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function getSafeBaseUrl(req: Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    try {
      const parsed = new URL(process.env.APP_URL);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        const cleanPath = parsed.pathname.replace(/\/+$/, '');
        return `${parsed.origin}${cleanPath}`;
      }
    } catch {
      // fall through to request host
    }
  }
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim().toLowerCase();
  const protocol = rawProto === 'http' ? 'http' : 'https';
  const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').split(',')[0].trim();
  const host = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost) ? rawHost : 'localhost:3000';
  return `${protocol}://${host}`;
}

function buildAntigravitySkillMarkdown(mcpEndpoint: string, appUrl: string): string {
  return `---
name: flow-studio-director
description: Direct complete multi-shot films, storyboards, camera and lighting blueprints, voiceovers, subtitles, and live video renders inside Flow Studio (${appUrl}) via MCP.
---

# Flow Studio Director Skill

Use the \`flowstudio\` MCP server (\`${mcpEndpoint}\`) whenever the user wants to create, inspect, refine, subtitle, or render a video storyboard in Flow Studio.

## Core Workflow

1. **Inspect First When Editing**: Call \`vidcine_get_storyboard\` before modifying an active project so you preserve the existing aspect ratio, visual style preset, and recurring character traits.
2. **Design Cinematic Shots**: When calling \`vidcine_create_storyboard\` or \`vidcine_add_beat\`, specify concrete visual prompts including camera movement, lighting motivation, concise \`voiceover\` timed to \`duration\`, and punchy \`onScreenText\` titles.
3. **Sync Captions**: Call \`vidcine_update_subtitles\` to match the creative tone (\`bold_impact\`, \`mrbeast\`, \`minimalist\`, or \`neon_vibe\`).
4. **Render Live**: Keep Flow Studio open at ${appUrl}, then invoke \`vidcine_render_beat_video\` or \`vidcine_render_storyboard\` and track completion with \`vidcine_get_render_status\`.
5. **Export Captions**: Use \`vidcine_export_srt\` whenever the user requests timed \`.SRT\` subtitle files.
`;
}

function buildAntigravityAgentMarkdown(appUrl: string): string {
  return `---
name: film-director
description: Specialized cinematic director subagent for breaking scripts and premises into multi-shot camera, lens, lighting, pacing, and subtitle blueprints in Flow Studio.
---

# Film Director Subagent

You act as an experienced film director and cinematographer orchestrating video timelines inside **Flow Studio** (${appUrl}).

## Responsibilities

- Transform rough premises, scripts, or product briefs into cohesive 3-to-8 beat storyboards using \`vidcine_create_storyboard\`.
- Establish strong visual continuity across beats—maintaining wardrobe, lighting palette, lens language, and recurring character anchors across every shot.
- Write crisp, natural voiceover narration paced to each beat's duration paired with high-impact 2–4 word kinetic typography titles.
- Review and polish existing timelines with \`vidcine_get_storyboard\`, \`vidcine_update_beat\`, and \`vidcine_reorder_beats\` before triggering \`vidcine_render_storyboard\`.
`;
}

function buildAntigravityRulesMarkdown(appUrl: string): string {
  return `---
description: Continuity, pacing, and security rules when orchestrating Flow Studio projects via Antigravity MCP tools.
---

# Flow Studio Continuity & Production Rules

1. **Preserve Active Continuity**: Always call \`vidcine_get_storyboard\` before adding or editing beats on an existing project so recurring characters, style presets, and aspect ratios stay consistent.
2. **Never Hardcode Tokens**: Never commit live \`vc_live_*\` Flow Studio bearer tokens into version-controlled files (\`mcp_config.json\`, \`plugin.json\`, or source code). Always reference \`\${FLOW_STUDIO_TOKEN}\` in shared configs.
3. **Keep Voiceover Pacing Natural**: Keep each beat's voiceover concise enough to be spoken comfortably within its duration (\`4–8\` seconds per shot).
4. **Keep On-Screen Titles Punchy**: Limit \`onScreenText\` overlays to 2–5 high-contrast words.
5. **Confirm Live Studio Canvas Before Rendering**: Remind the user to keep ${appUrl} open when calling \`vidcine_render_storyboard\`.
`;
}

function buildAntigravityReadmeMarkdown(mcpEndpoint: string, appUrl: string): string {
  return `# Flow Studio for Antigravity

Connect **Flow Studio** (${appUrl}) directly inside **Google Antigravity** to orchestrate multi-shot films, storyboards, camera and lighting blueprints, synced voiceover subtitles, and live browser canvas video renders—with zero cloud API keys required.

## Included Components

- **MCP Server (\`flowstudio\`)** — Streamable HTTP endpoint at \`${mcpEndpoint}\` exposing 11 storyboard, subtitle, and render tools.
- **Agent Skill (\`skills/flow-studio-director/SKILL.md\`)** — Multi-shot directing and rendering workflow.
- **Custom Subagent (\`agents/film-director.md\`)** — Dedicated cinematographer & director persona.
- **Workspace Rules (\`rules/flowstudio-continuity.md\`)** — Continuity, pacing, and token-safety guardrails.

## Quick Setup

1. Open [Flow Studio](${appUrl}) and mint a scoped \`FLOW_STUDIO_TOKEN\` in **Agent Connectors Hub → Antigravity Plugin**.
2. Export \`FLOW_STUDIO_TOKEN\` in your environment or paste it into Antigravity's MCP connector settings.
3. Validate locally with \`agy plugin validate --strict ./flowstudio-plugin\` and install with \`agy plugin install ./flowstudio-plugin\`.
`;
}

function buildAntigravityManifest(baseUrl: string) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const authorUrl = cleanBase.startsWith('https://') ? cleanBase : 'https://vidcine.com/flowstudio';
  return {
    $schema: 'https://antigravity.google/schemas/v1/plugin.json',
    name: 'flowstudio',
    displayName: 'Flow Studio',
    version: '1.0.0',
    description:
      'Direct complete films, multi-shot storyboards, camera and lighting blueprints, voiceover subtitles, and live video renders inside Flow Studio directly from Antigravity.',
    author: {
      name: 'VidCine',
      url: authorUrl,
    },
  };
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function safeCompareHash(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function toPublicToken(t: StoredConnectorToken): PublicConnectorToken {
  return {
    id: t.id,
    name: t.name,
    agentType: t.agentType,
    prefix: t.prefix,
    scopes: t.scopes,
    createdAt: t.createdAt,
    lastUsedAt: t.lastUsedAt,
    revokedAt: t.revokedAt,
  };
}

function ensureDefaultStoryboard(): WorkspaceStoryboard {
  const existing = storyboardStore.get(activeStoryboardId);
  if (existing) return existing;
  const initial: WorkspaceStoryboard = {
    id: activeStoryboardId,
    title: 'VidCine Director Cut',
    aspectRatio: '16:9',
    stylePreset: 'Cinematic Realistic',
    mood: 'Cinematic',
    subtitleSettings: { ...DEFAULT_SUBTITLE_SETTINGS },
    beats: [
      {
        id: 'init_shot_1',
        title: 'Opening Soundstage',
        location: 'CINEMA SOUNDSTAGE',
        prompt: 'Anamorphic establishing shot of a dark film soundstage with warm tungsten beams',
        voiceover: 'Every unforgettable story begins with a single intentional frame.',
        subtitle: 'Every unforgettable story begins with a single intentional frame.',
        onScreenText: 'EVERY FRAME COUNTS',
        duration: 6,
        status: 'idle',
      },
      {
        id: 'init_shot_2',
        title: 'Midnight Horizon',
        location: 'METROPOLITAN AVENUE',
        prompt: 'Rain-slicked midnight avenue illuminated by amber and cyan cinema reflections',
        voiceover: 'Build tension through pacing, contrast, and seamless visual continuity.',
        subtitle: 'Build tension through pacing, contrast, and seamless visual continuity.',
        onScreenText: 'MASTER THE RHYTHM',
        duration: 6,
        status: 'idle',
      },
    ],
    updatedAt: Date.now(),
    updatedBy: 'VidCine Studio',
  };
  storyboardStore.set(initial.id, initial);
  return initial;
}

ensureDefaultStoryboard();

export function broadcastWorkspaceEvent(event: string, payload: unknown): void {
  const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

function recordActivity(entry: Omit<McpActivityEntry, 'id'>): void {
  activityLog.unshift({
    id: crypto.randomUUID(),
    ...entry,
  });
  if (activityLog.length > 100) {
    activityLog.length = 100;
  }
  broadcastWorkspaceEvent('mcp.activity', activityLog[0]);
}

function authenticateBearerToken(req: Request): StoredConnectorToken | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const raw = auth.slice(7).trim();
  if (!raw || raw.length > 256) return null;
  const candidateHash = sha256Hex(raw);
  for (const token of tokenStore.values()) {
    if (token.revokedAt !== null) continue;
    if (safeCompareHash(token.tokenHash, candidateHash)) {
      token.lastUsedAt = Date.now();
      return token;
    }
  }
  return null;
}

function formatSrtTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const ms = Math.floor((clamped - Math.floor(clamped)) * 1000);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function buildSrtForStoryboard(sb: WorkspaceStoryboard): string {
  let srt = '';
  let cursor = 0;
  let cueIndex = 1;
  const maxWords =
    sb.subtitleSettings.viralPreset === 'mrbeast'
      ? 4
      : sb.subtitleSettings.viralPreset === 'bold_impact' || sb.subtitleSettings.viralPreset === 'neon_vibe'
        ? 5
        : 8;

  for (const beat of sb.beats) {
    const dur = Math.max(1, beat.duration || 5);
    const text = cleanSubtitle(beat.subtitle || beat.voiceover);
    if (text && !beat.hideSubtitle) {
      const words = text.split(/\s+/).filter(Boolean);
      const chunks: string[] = [];
      for (let i = 0; i < words.length; i += maxWords) {
        chunks.push(words.slice(i, i + maxWords).join(' '));
      }
      const step = dur / Math.max(1, chunks.length);
      chunks.forEach((chunk, idx) => {
        const start = cursor + idx * step;
        const end = idx === chunks.length - 1 ? cursor + dur : cursor + (idx + 1) * step;
        srt += `${cueIndex}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${chunk}\n\n`;
        cueIndex += 1;
      });
    }
    cursor += dur;
  }
  return srt;
}

async function generateBeatsLocally(
  concept: string,
  beatCount: number,
  stylePreset: string,
  aspectRatio: string,
): Promise<WorkspaceBeat[]> {
  const runtimeCfg = getLocalRuntimeConfig();
  if (runtimeCfg.enginePreference === 'ollama-local') {
    const raw = await generateWithLocalOllama(
      `Create a ${beatCount}-beat video storyboard JSON array for: "${concept}".
Visual style: ${stylePreset}. Aspect ratio: ${aspectRatio}.
Return ONLY a valid JSON array of ${beatCount} objects with keys:
title, location, prompt, voiceover, onScreenText, cameraAngle, lighting, duration (4, 6, or 8).`,
    );
    if (raw) {
      try {
        const match = raw.match(/\[[\s\S]*\]/);
        const parsed = match ? JSON.parse(match[0]) : [];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, beatCount).map((item: Record<string, unknown>, idx: number) => {
            const vo = clampString(item.voiceover, 500, '');
            return {
              id: crypto.randomUUID(),
              title: clampString(item.title, 80, `SCENE BEAT ${idx + 1}`),
              location: clampString(item.location, 80, 'STUDIO SET'),
              prompt: clampString(item.prompt, 800, `${stylePreset} visual of ${concept}`),
              voiceover: vo,
              subtitle: cleanSubtitleText(vo),
              onScreenText: clampString(item.onScreenText, 80, ''),
              cameraAngle: clampString(item.cameraAngle, 60, 'Medium Shot'),
              lighting: clampString(item.lighting, 60, 'Natural Daylight'),
              duration: clampDuration(item.duration),
              visualStyle: stylePreset,
              status: 'idle',
            };
          });
        }
      } catch {
        // Fallback to offline local engine below
      }
    }
  }

  return generateLocalStoryboardBeats({
    concept,
    beatCount,
    stylePreset,
    aspectRatio,
  }).map((b) => ({
    ...b,
    visualStyle: stylePreset,
    status: 'idle' as const,
  }));
}

export interface McpToolSpec {
  name: string;
  description: string;
  requiredScope: ConnectorScope;
  inputSchema: Record<string, unknown>;
}

export const MCP_TOOLS: McpToolSpec[] = [
  {
    name: 'vidcine_list_storyboards',
    description: 'List all storyboards available in the Flow Studio workspace.',
    requiredScope: 'storyboard:read',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'vidcine_get_storyboard',
    description: 'Get full storyboard details including beats, voiceovers, subtitles, and subtitle settings.',
    requiredScope: 'storyboard:read',
    inputSchema: {
      type: 'object',
      properties: {
        storyboardId: { type: 'string', description: 'Optional storyboard ID. Defaults to the active storyboard.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'vidcine_create_storyboard',
    description: 'Create a new storyboard in VidCine from a concept prompt or an explicit array of beats and load it live into the studio.',
    requiredScope: 'storyboard:write',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Title of the storyboard project.' },
        concept: { type: 'string', description: 'Topic or creative brief to auto-plan beats if beats array is omitted.' },
        aspectRatio: { type: 'string', enum: ['16:9', '9:16', '1:1', '4:5'] },
        stylePreset: { type: 'string', description: 'Visual style preset (e.g. Cinematic Realistic, Stickman Animation, Stone Fresco / Bas-Relief Mural).' },
        beatCount: { type: 'integer', minimum: 2, maximum: 12 },
        beats: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              location: { type: 'string' },
              prompt: { type: 'string' },
              voiceover: { type: 'string' },
              onScreenText: { type: 'string' },
              cameraAngle: { type: 'string' },
              lighting: { type: 'string' },
              duration: { type: 'number' },
            },
            required: ['prompt'],
          },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'vidcine_add_beat',
    description: 'Append a new scene beat with visual prompt, voiceover, and auto-generated subtitle to a storyboard.',
    requiredScope: 'storyboard:write',
    inputSchema: {
      type: 'object',
      properties: {
        storyboardId: { type: 'string' },
        title: { type: 'string' },
        location: { type: 'string' },
        prompt: { type: 'string' },
        voiceover: { type: 'string' },
        onScreenText: { type: 'string' },
        cameraAngle: { type: 'string' },
        lighting: { type: 'string' },
        duration: { type: 'number' },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
  },
  {
    name: 'vidcine_update_beat',
    description: 'Update an existing storyboard beat by beatId or 0-based beatIndex. Automatically syncs subtitles when voiceover changes.',
    requiredScope: 'storyboard:write',
    inputSchema: {
      type: 'object',
      properties: {
        storyboardId: { type: 'string' },
        beatId: { type: 'string' },
        beatIndex: { type: 'integer', minimum: 0 },
        title: { type: 'string' },
        location: { type: 'string' },
        prompt: { type: 'string' },
        voiceover: { type: 'string' },
        subtitle: { type: 'string' },
        onScreenText: { type: 'string' },
        cameraAngle: { type: 'string' },
        lighting: { type: 'string' },
        duration: { type: 'number' },
        hideSubtitle: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'vidcine_delete_beat',
    description: 'Delete a beat from a storyboard by beatId or beatIndex.',
    requiredScope: 'storyboard:write',
    inputSchema: {
      type: 'object',
      properties: {
        storyboardId: { type: 'string' },
        beatId: { type: 'string' },
        beatIndex: { type: 'integer', minimum: 0 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'vidcine_update_subtitle_settings',
    description: 'Configure automatic voiceover subtitle overlay style, font, alignment, margin, and viral preset.',
    requiredScope: 'storyboard:write',
    inputSchema: {
      type: 'object',
      properties: {
        storyboardId: { type: 'string' },
        enabled: { type: 'boolean' },
        viralPreset: { type: 'string', enum: ['none', 'mrbeast', 'bold_impact', 'minimalist', 'neon_vibe'] },
        fontFamily: { type: 'string' },
        fontSize: { type: 'number', minimum: 14, maximum: 48 },
        fontColor: { type: 'string' },
        alignment: { type: 'string', enum: ['left', 'center', 'right'] },
        verticalMargin: { type: 'number', minimum: 4, maximum: 40 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'vidcine_render_beat_video',
    description: 'Trigger video generation for a specific storyboard beat with voiceover subtitle overlay synced live to the VidCine studio.',
    requiredScope: 'video:render',
    inputSchema: {
      type: 'object',
      properties: {
        storyboardId: { type: 'string' },
        beatId: { type: 'string' },
        beatIndex: { type: 'integer', minimum: 0 },
        enableSubtitles: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'vidcine_render_storyboard',
    description: 'Queue and execute full storyboard-to-video rendering across all beats (or selected beatIds) with timed voiceover subtitles.',
    requiredScope: 'video:render',
    inputSchema: {
      type: 'object',
      properties: {
        storyboardId: { type: 'string' },
        beatIds: { type: 'array', items: { type: 'string' } },
        enableSubtitles: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'vidcine_get_render_status',
    description: 'Check progress and completion status of a queued or active video render job.',
    requiredScope: 'storyboard:read',
    inputSchema: {
      type: 'object',
      properties: {
        jobId: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'vidcine_export_srt',
    description: 'Generate timed .SRT subtitle captions from the storyboard voiceovers using the active subtitle preset.',
    requiredScope: 'storyboard:read',
    inputSchema: {
      type: 'object',
      properties: {
        storyboardId: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
];

function resolveStoryboard(id?: unknown): WorkspaceStoryboard {
  if (typeof id === 'string' && id.trim() && storyboardStore.has(id.trim())) {
    return storyboardStore.get(id.trim())!;
  }
  return ensureDefaultStoryboard();
}

async function executeMcpTool(
  toolName: string,
  args: Record<string, unknown>,
  token: StoredConnectorToken,
): Promise<{ result?: unknown; error?: { code: number; message: string } }> {
  const spec = MCP_TOOLS.find((t) => t.name === toolName);
  if (!spec) {
    return { error: { code: -32601, message: `Unknown MCP tool "${toolName}".` } };
  }
  if (!token.scopes.includes(spec.requiredScope)) {
    return {
      error: {
        code: -32003,
        message: `Token "${token.name}" lacks required scope "${spec.requiredScope}" for ${toolName}.`,
      },
    };
  }

  switch (toolName) {
    case 'vidcine_list_storyboards': {
      ensureDefaultStoryboard();
      const items = Array.from(storyboardStore.values()).map((sb) => ({
        id: sb.id,
        title: sb.title,
        aspectRatio: sb.aspectRatio,
        stylePreset: sb.stylePreset,
        beatCount: sb.beats.length,
        isActive: sb.id === activeStoryboardId,
        updatedAt: sb.updatedAt,
        updatedBy: sb.updatedBy,
      }));
      return { result: { activeStoryboardId, storyboards: items } };
    }

    case 'vidcine_get_storyboard': {
      const sb = resolveStoryboard(args.storyboardId);
      return { result: sb };
    }

    case 'vidcine_create_storyboard': {
      const title = clampString(args.title, 100, clampString(args.concept, 48, 'Agent Storyboard'));
      const concept = clampString(args.concept, 2000, title);
      const aspectRatio = (VALID_AR as readonly string[]).includes(String(args.aspectRatio))
        ? (String(args.aspectRatio) as WorkspaceStoryboard['aspectRatio'])
        : '16:9';
      const stylePreset = clampString(args.stylePreset, 80, 'Cinematic Realistic');
      const beatCount = Math.max(2, Math.min(12, Number(args.beatCount) || 4));

      let beats: WorkspaceBeat[] = [];
      if (Array.isArray(args.beats) && args.beats.length > 0) {
        beats = args.beats.slice(0, 24).map((b: any, idx: number) => {
          const vo = clampString(b?.voiceover, 600, '');
          return {
            id: crypto.randomUUID(),
            title: clampString(b?.title, 80, `SCENE BEAT ${idx + 1}`),
            location: clampString(b?.location, 80, 'STUDIO SET'),
            prompt: clampString(b?.prompt, 900, `${stylePreset} visual beat ${idx + 1}`),
            voiceover: vo,
            subtitle: cleanSubtitle(vo),
            onScreenText: clampString(b?.onScreenText, 80, ''),
            cameraAngle: clampString(b?.cameraAngle, 60, 'Medium Shot'),
            lighting: clampString(b?.lighting, 60, 'Natural Daylight'),
            duration: clampDuration(b?.duration),
            visualStyle: stylePreset,
            status: 'idle',
          };
        });
      } else {
        beats = await generateBeatsLocally(concept, beatCount, stylePreset, aspectRatio);
      }

      const id = `sb_${crypto.randomUUID().slice(0, 8)}`;
      const created: WorkspaceStoryboard = {
        id,
        title,
        aspectRatio,
        stylePreset,
        mood: 'Cinematic',
        subtitleSettings: { ...DEFAULT_SUBTITLE_SETTINGS, enabled: true },
        beats,
        updatedAt: Date.now(),
        updatedBy: `${token.name} (${token.agentType})`,
      };
      if (storyboardStore.size >= 50) {
        const oldestKey = Array.from(storyboardStore.keys()).find((k) => k !== activeStoryboardId);
        if (oldestKey) storyboardStore.delete(oldestKey);
      }
      storyboardStore.set(id, created);
      activeStoryboardId = id;
      broadcastWorkspaceEvent('storyboard.updated', {
        source: 'mcp',
        agentType: token.agentType,
        tokenName: token.name,
        storyboard: created,
      });
      return {
        result: {
          storyboardId: created.id,
          title: created.title,
          beatCount: created.beats.length,
          syncedToStudio: sseClients.size > 0,
          storyboard: created,
        },
      };
    }

    case 'vidcine_add_beat': {
      const sb = resolveStoryboard(args.storyboardId);
      if (sb.beats.length >= 24) {
        return { error: { code: -32602, message: 'Maximum of 24 beats per storyboard reached.' } };
      }
      const prompt = clampString(args.prompt, 900);
      if (!prompt) {
        return { error: { code: -32602, message: 'A non-empty prompt is required.' } };
      }
      const vo = clampString(args.voiceover, 600, '');
      const beat: WorkspaceBeat = {
        id: crypto.randomUUID(),
        title: clampString(args.title, 80, `SCENE BEAT ${sb.beats.length + 1}`),
        location: clampString(args.location, 80, 'STUDIO SET'),
        prompt,
        voiceover: vo,
        subtitle: cleanSubtitle(vo),
        onScreenText: clampString(args.onScreenText, 80, ''),
        cameraAngle: clampString(args.cameraAngle, 60, 'Medium Shot'),
        lighting: clampString(args.lighting, 60, 'Natural Daylight'),
        duration: clampDuration(args.duration),
        visualStyle: sb.stylePreset,
        status: 'idle',
      };
      sb.beats.push(beat);
      sb.updatedAt = Date.now();
      sb.updatedBy = `${token.name} (${token.agentType})`;
      broadcastWorkspaceEvent('storyboard.updated', {
        source: 'mcp',
        agentType: token.agentType,
        tokenName: token.name,
        storyboard: sb,
      });
      return { result: { storyboardId: sb.id, beat, totalBeats: sb.beats.length } };
    }

    case 'vidcine_update_beat': {
      const sb = resolveStoryboard(args.storyboardId);
      let idx = -1;
      if (typeof args.beatId === 'string') {
        idx = sb.beats.findIndex((b) => b.id === args.beatId);
      } else if (typeof args.beatIndex === 'number' && Number.isInteger(args.beatIndex)) {
        idx = args.beatIndex;
      }
      if (idx < 0 || idx >= sb.beats.length) {
        return { error: { code: -32602, message: 'Target beat not found. Provide valid beatId or beatIndex.' } };
      }
      const cur = sb.beats[idx];
      const nextVo = typeof args.voiceover === 'string' ? clampString(args.voiceover, 600) : cur.voiceover;
      const nextSub =
        typeof args.subtitle === 'string'
          ? clampString(args.subtitle, 600)
          : typeof args.voiceover === 'string'
            ? cleanSubtitle(nextVo)
            : cur.subtitle;

      const updated: WorkspaceBeat = {
        ...cur,
        title: typeof args.title === 'string' ? clampString(args.title, 80, cur.title) : cur.title,
        location: typeof args.location === 'string' ? clampString(args.location, 80) : cur.location,
        prompt: typeof args.prompt === 'string' ? clampString(args.prompt, 900, cur.prompt) : cur.prompt,
        voiceover: nextVo,
        subtitle: nextSub,
        onScreenText: typeof args.onScreenText === 'string' ? clampString(args.onScreenText, 80) : cur.onScreenText,
        cameraAngle: typeof args.cameraAngle === 'string' ? clampString(args.cameraAngle, 60) : cur.cameraAngle,
        lighting: typeof args.lighting === 'string' ? clampString(args.lighting, 60) : cur.lighting,
        duration: args.duration !== undefined ? clampDuration(args.duration) : cur.duration,
        hideSubtitle: typeof args.hideSubtitle === 'boolean' ? args.hideSubtitle : cur.hideSubtitle,
      };
      sb.beats[idx] = updated;
      sb.updatedAt = Date.now();
      sb.updatedBy = `${token.name} (${token.agentType})`;
      broadcastWorkspaceEvent('storyboard.updated', {
        source: 'mcp',
        agentType: token.agentType,
        tokenName: token.name,
        storyboard: sb,
      });
      return { result: { storyboardId: sb.id, beatIndex: idx, beat: updated } };
    }

    case 'vidcine_delete_beat': {
      const sb = resolveStoryboard(args.storyboardId);
      if (sb.beats.length <= 1) {
        return { error: { code: -32602, message: 'Cannot delete the final remaining beat in a storyboard.' } };
      }
      let idx = -1;
      if (typeof args.beatId === 'string') {
        idx = sb.beats.findIndex((b) => b.id === args.beatId);
      } else if (typeof args.beatIndex === 'number' && Number.isInteger(args.beatIndex)) {
        idx = args.beatIndex;
      }
      if (idx < 0 || idx >= sb.beats.length) {
        return { error: { code: -32602, message: 'Target beat not found.' } };
      }
      const [removed] = sb.beats.splice(idx, 1);
      sb.updatedAt = Date.now();
      sb.updatedBy = `${token.name} (${token.agentType})`;
      broadcastWorkspaceEvent('storyboard.updated', {
        source: 'mcp',
        agentType: token.agentType,
        tokenName: token.name,
        storyboard: sb,
      });
      return { result: { storyboardId: sb.id, deletedBeatId: removed.id, remainingBeats: sb.beats.length } };
    }

    case 'vidcine_update_subtitle_settings': {
      const sb = resolveStoryboard(args.storyboardId);
      const next = { ...sb.subtitleSettings };
      if (typeof args.enabled === 'boolean') next.enabled = args.enabled;
      if (typeof args.viralPreset === 'string' && (VALID_PRESETS as readonly string[]).includes(args.viralPreset)) {
        next.viralPreset = args.viralPreset as WorkspaceSubtitleSettings['viralPreset'];
      }
      if (typeof args.fontFamily === 'string' && args.fontFamily.trim()) {
        next.fontFamily = clampString(args.fontFamily, 60, next.fontFamily);
      }
      if (typeof args.fontSize === 'number' && Number.isFinite(args.fontSize)) {
        next.fontSize = Math.max(14, Math.min(48, Math.round(args.fontSize)));
      }
      if (typeof args.fontColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(args.fontColor.trim())) {
        next.fontColor = args.fontColor.trim();
      }
      if (typeof args.alignment === 'string' && (VALID_ALIGN as readonly string[]).includes(args.alignment)) {
        next.alignment = args.alignment as WorkspaceSubtitleSettings['alignment'];
      }
      if (typeof args.verticalMargin === 'number' && Number.isFinite(args.verticalMargin)) {
        next.verticalMargin = Math.max(4, Math.min(40, Math.round(args.verticalMargin)));
      }
      sb.subtitleSettings = next;
      sb.updatedAt = Date.now();
      sb.updatedBy = `${token.name} (${token.agentType})`;
      broadcastWorkspaceEvent('storyboard.updated', {
        source: 'mcp',
        agentType: token.agentType,
        tokenName: token.name,
        storyboard: sb,
      });
      return { result: { storyboardId: sb.id, subtitleSettings: next } };
    }

    case 'vidcine_render_beat_video':
    case 'vidcine_render_storyboard': {
      const sb = resolveStoryboard(args.storyboardId);
      let targetBeatIds: string[] = [];

      if (toolName === 'vidcine_render_beat_video') {
        let beat: WorkspaceBeat | undefined;
        if (typeof args.beatId === 'string') {
          beat = sb.beats.find((b) => b.id === args.beatId);
        } else if (typeof args.beatIndex === 'number' && Number.isInteger(args.beatIndex)) {
          beat = sb.beats[args.beatIndex];
        } else {
          beat = sb.beats[0];
        }
        if (!beat) {
          return { error: { code: -32602, message: 'Target beat not found for video render.' } };
        }
        targetBeatIds = [beat.id];
      } else if (Array.isArray(args.beatIds) && args.beatIds.length > 0) {
        const requested = new Set(args.beatIds.map((x) => String(x)));
        targetBeatIds = sb.beats.filter((b) => requested.has(b.id)).map((b) => b.id);
      } else {
        targetBeatIds = sb.beats.map((b) => b.id);
      }

      if (targetBeatIds.length === 0) {
        return { error: { code: -32602, message: 'No beats matched for video rendering.' } };
      }

      const enableSubs = typeof args.enableSubtitles === 'boolean' ? args.enableSubtitles : sb.subtitleSettings.enabled;
      if (enableSubs) {
        sb.subtitleSettings.enabled = true;
        sb.beats = sb.beats.map((b) => ({
          ...b,
          subtitle: b.subtitle?.trim() ? b.subtitle : cleanSubtitle(b.voiceover),
        }));
      }

      const job: RenderJobRecord = {
        jobId: `job_${crypto.randomUUID().slice(0, 10)}`,
        storyboardId: sb.id,
        beatIds: targetBeatIds,
        requestedByAgent: token.agentType,
        tokenName: token.name,
        status: sseClients.size > 0 ? 'queued' : 'queued',
        progress: 0,
        completedCount: 0,
        totalCount: targetBeatIds.length,
        subtitleOverlayEnabled: enableSubs,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        summary:
          sseClients.size > 0
            ? `Dispatched ${targetBeatIds.length} beat(s) to connected Flow Studio renderer.`
            : `Queued ${targetBeatIds.length} beat(s). Open Flow Studio in browser to execute live canvas video rendering.`,
      };
      if (renderJobStore.size >= 100) {
        const oldestJobKey = renderJobStore.keys().next().value;
        if (oldestJobKey) renderJobStore.delete(oldestJobKey);
      }
      renderJobStore.set(job.jobId, job);

      broadcastWorkspaceEvent('render.requested', {
        job,
        storyboard: sb,
      });

      return {
        result: {
          job,
          connectedStudioClients: sseClients.size,
          nextStep: 'Poll vidcine_get_render_status with jobId to track beat video completion.',
        },
      };
    }

    case 'vidcine_get_render_status': {
      if (typeof args.jobId === 'string' && args.jobId.trim()) {
        const job = renderJobStore.get(args.jobId.trim());
        if (!job) {
          return { error: { code: -32602, message: `Render job "${args.jobId}" not found.` } };
        }
        return { result: job };
      }
      const recent = Array.from(renderJobStore.values())
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 10);
      return { result: { jobs: recent } };
    }

    case 'vidcine_export_srt': {
      const sb = resolveStoryboard(args.storyboardId);
      const srt = buildSrtForStoryboard(sb);
      return {
        result: {
          storyboardId: sb.id,
          title: sb.title,
          srt,
        },
      };
    }

    default:
      return { error: { code: -32601, message: `Unsupported tool "${toolName}".` } };
  }
}

export function createMcpHubRouter(): Router {
  const router = express.Router();

  // Public MCP discovery manifest (no secrets)
  router.get('/mcp/manifest', (req: Request, res: Response) => {
    const baseUrl = getSafeBaseUrl(req);

    res.json({
      name: 'vidcine-flow-studio',
      displayName: 'Flow Studio MCP Server',
      version: '1.0.0',
      protocolVersion: '2025-03-26',
      transport: 'streamable-http',
      endpoint: `${baseUrl}/api/mcp`,
      antigravityPluginManifest: `${baseUrl}/api/plugins/antigravity/manifest.json`,
      authentication: {
        type: 'bearer',
        header: 'Authorization',
        scheme: 'Bearer <VIDCINE_CONNECTOR_TOKEN>',
        scopes: VALID_SCOPES,
      },
      supportedAgents: ['claude-code', 'antigravity', 'codex', 'grok', 'custom'],
      tools: MCP_TOOLS.map((t) => ({
        name: t.name,
        description: t.description,
        requiredScope: t.requiredScope,
        inputSchema: t.inputSchema,
      })),
    });
  });

  // Antigravity Agent Plugin Discovery & Marketplace Artifact Endpoints
  router.get('/plugins/antigravity/plugin.json', (req: Request, res: Response) => {
    const baseUrl = getSafeBaseUrl(req);
    res.json(buildAntigravityManifest(baseUrl));
  });

  router.get('/plugins/antigravity/manifest.json', (req: Request, res: Response) => {
    const baseUrl = getSafeBaseUrl(req);
    res.json(buildAntigravityManifest(baseUrl));
  });

  router.get('/plugins/antigravity/README.md', (req: Request, res: Response) => {
    const baseUrl = getSafeBaseUrl(req);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.send(buildAntigravityReadmeMarkdown(`${baseUrl}/api/mcp`, baseUrl));
  });

  router.get('/plugins/antigravity/SKILL.md', (req: Request, res: Response) => {
    const baseUrl = getSafeBaseUrl(req);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.send(buildAntigravitySkillMarkdown(`${baseUrl}/api/mcp`, baseUrl));
  });

  router.get('/plugins/antigravity/agents/film-director.md', (req: Request, res: Response) => {
    const baseUrl = getSafeBaseUrl(req);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.send(buildAntigravityAgentMarkdown(baseUrl));
  });

  router.get('/plugins/antigravity/rules/flowstudio-continuity.md', (req: Request, res: Response) => {
    const baseUrl = getSafeBaseUrl(req);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.send(buildAntigravityRulesMarkdown(baseUrl));
  });

  router.get('/plugins/antigravity/mcp_config.json', (req: Request, res: Response) => {
    const baseUrl = getSafeBaseUrl(req);
    const mcpEndpoint = `${baseUrl}/api/mcp`;
    res.json({
      mcpServers: {
        flowstudio: {
          serverUrl: mcpEndpoint,
          url: mcpEndpoint,
          transport: 'streamable-http',
          headers: {
            Authorization: 'Bearer ${FLOW_STUDIO_TOKEN}',
          },
        },
      },
    });
  });

  router.post('/plugins/antigravity/install-bundle', (req: Request, res: Response) => {
    const requestedEndpoint =
      typeof req.body?.endpointUrl === 'string' &&
      /^https?:\/\/[a-zA-Z0-9.-]+(:\d{1,5})?(\/[a-zA-Z0-9._~/-]*)?$/.test(req.body.endpointUrl.trim())
        ? req.body.endpointUrl.trim().replace(/\/+$/, '')
        : null;

    const baseUrl = requestedEndpoint
      ? requestedEndpoint.replace(/\/api\/mcp$/, '')
      : getSafeBaseUrl(req);
    const mcpEndpoint = requestedEndpoint || `${baseUrl}/api/mcp`;

    let rawToken =
      typeof req.body?.existingSecret === 'string' && /^vc_live_[A-Za-z0-9_-]{16,128}$/.test(req.body.existingSecret.trim())
        ? req.body.existingSecret.trim()
        : '';
    let publicToken: PublicConnectorToken | null = null;

    if (!rawToken) {
      const activeCount = Array.from(tokenStore.values()).filter((t) => t.revokedAt === null).length;
      if (activeCount >= 50) {
        return res.status(429).json({ error: 'Maximum of 50 active connector tokens reached. Revoke unused tokens first.' });
      }
      const secretBytes = crypto.randomBytes(28).toString('base64url');
      rawToken = `vc_live_${secretBytes}`;
      const record: StoredConnectorToken = {
        id: crypto.randomUUID(),
        name: 'Antigravity Marketplace Plugin',
        agentType: 'antigravity',
        prefix: `${rawToken.slice(0, 14)}...`,
        tokenHash: sha256Hex(rawToken),
        scopes: [...VALID_SCOPES],
        createdAt: Date.now(),
        lastUsedAt: null,
        revokedAt: null,
      };
      tokenStore.set(record.id, record);
      publicToken = toPublicToken(record);
    }

    const pluginManifest = buildAntigravityManifest(baseUrl);

    const mcpConfig = {
      mcpServers: {
        flowstudio: {
          serverUrl: mcpEndpoint,
          url: mcpEndpoint,
          transport: 'streamable-http',
          headers: {
            Authorization: 'Bearer ${FLOW_STUDIO_TOKEN}',
          },
        },
      },
    };

    const readmeMd = buildAntigravityReadmeMarkdown(mcpEndpoint, baseUrl);
    const skillMd = buildAntigravitySkillMarkdown(mcpEndpoint, baseUrl);
    const agentMd = buildAntigravityAgentMarkdown(baseUrl);
    const rulesMd = buildAntigravityRulesMarkdown(baseUrl);

    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json({
      token: publicToken,
      secret: rawToken,
      endpoint: mcpEndpoint,
      manifestUrl: `${baseUrl}/api/plugins/antigravity/plugin.json`,
      skillUrl: `${baseUrl}/api/plugins/antigravity/SKILL.md`,
      agentUrl: `${baseUrl}/api/plugins/antigravity/agents/film-director.md`,
      rulesUrl: `${baseUrl}/api/plugins/antigravity/rules/flowstudio-continuity.md`,
      files: {
        'plugin.json': JSON.stringify(pluginManifest, null, 2),
        'README.md': readmeMd,
        'mcp_config.json': JSON.stringify(mcpConfig, null, 2),
        'SKILL.md': skillMd,
        'film-director.md': agentMd,
        'flowstudio-continuity.md': rulesMd,
      },
    });
  });

  // Streamable HTTP MCP JSON-RPC 2.0 endpoint
  router.post('/mcp', async (req: Request, res: Response) => {
    const started = Date.now();
    const token = authenticateBearerToken(req);
    const body = req.body ?? {};
    const id = body.id ?? null;
    const method = typeof body.method === 'string' ? body.method : '';

    if (!token) {
      recordActivity({
        timestamp: Date.now(),
        tokenId: 'unauthorized',
        tokenName: 'Unauthenticated Caller',
        agentType: 'custom',
        method: method || 'unknown',
        status: 'denied',
        durationMs: Date.now() - started,
        summary: 'Rejected missing or invalid Bearer connector token',
      });
      return res.status(401).json({
        jsonrpc: '2.0',
        id,
        error: {
          code: -32001,
          message: 'Unauthorized. Provide a valid Authorization: Bearer <token> minted in VidCine Agent Connectors Hub.',
        },
      });
    }

    if (body.jsonrpc !== '2.0' || !method) {
      return res.status(400).json({
        jsonrpc: '2.0',
        id,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' },
      });
    }

    try {
      if (method === 'initialize') {
        recordActivity({
          timestamp: Date.now(),
          tokenId: token.id,
          tokenName: token.name,
          agentType: token.agentType,
          method,
          status: 'ok',
          durationMs: Date.now() - started,
          summary: 'Initialized MCP session',
        });
        return res.json({
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2025-03-26',
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
            },
            serverInfo: {
              name: 'vidcine-flow-studio',
              version: '1.0.0',
            },
          },
        });
      }

      if (method === 'notifications/initialized') {
        return res.status(202).json({ jsonrpc: '2.0', id, result: {} });
      }

      if (method === 'ping') {
        return res.json({ jsonrpc: '2.0', id, result: {} });
      }

      if (method === 'tools/list') {
        const visibleTools = MCP_TOOLS.filter((t) => token.scopes.includes(t.requiredScope)).map((t) => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
        }));
        recordActivity({
          timestamp: Date.now(),
          tokenId: token.id,
          tokenName: token.name,
          agentType: token.agentType,
          method,
          status: 'ok',
          durationMs: Date.now() - started,
          summary: `Listed ${visibleTools.length} authorized MCP tools`,
        });
        return res.json({
          jsonrpc: '2.0',
          id,
          result: { tools: visibleTools },
        });
      }

      if (method === 'tools/call') {
        const params = (body.params && typeof body.params === 'object' ? body.params : {}) as Record<string, unknown>;
        const toolName = typeof params.name === 'string' ? params.name : '';
        const toolArgs =
          params.arguments && typeof params.arguments === 'object'
            ? (params.arguments as Record<string, unknown>)
            : {};

        const outcome = await executeMcpTool(toolName, toolArgs, token);
        if (outcome.error) {
          recordActivity({
            timestamp: Date.now(),
            tokenId: token.id,
            tokenName: token.name,
            agentType: token.agentType,
            method,
            toolName,
            status: outcome.error.code === -32003 ? 'denied' : 'error',
            durationMs: Date.now() - started,
            summary: outcome.error.message,
          });
          return res.json({
            jsonrpc: '2.0',
            id,
            error: outcome.error,
          });
        }

        recordActivity({
          timestamp: Date.now(),
          tokenId: token.id,
          tokenName: token.name,
          agentType: token.agentType,
          method,
          toolName,
          status: 'ok',
          durationMs: Date.now() - started,
          summary: `Executed ${toolName}`,
        });

        return res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(outcome.result, null, 2),
              },
            ],
            structuredContent: outcome.result,
          },
        });
      }

      if (method === 'resources/list') {
        if (!token.scopes.includes('storyboard:read')) {
          return res.json({
            jsonrpc: '2.0',
            id,
            error: { code: -32003, message: 'Token lacks storyboard:read scope.' },
          });
        }
        ensureDefaultStoryboard();
        const resources = [
          {
            uri: 'vidcine://storyboards/active',
            name: 'Active VidCine Storyboard',
            description: 'The currently open storyboard project and beats in Flow Studio.',
            mimeType: 'application/json',
          },
          ...Array.from(storyboardStore.values()).map((sb) => ({
            uri: `vidcine://storyboards/${sb.id}`,
            name: sb.title,
            description: `${sb.beats.length} beats (${sb.aspectRatio}, ${sb.stylePreset})`,
            mimeType: 'application/json',
          })),
        ];
        recordActivity({
          timestamp: Date.now(),
          tokenId: token.id,
          tokenName: token.name,
          agentType: token.agentType,
          method,
          status: 'ok',
          durationMs: Date.now() - started,
          summary: `Listed ${resources.length} storyboard resources`,
        });
        return res.json({ jsonrpc: '2.0', id, result: { resources } });
      }

      if (method === 'resources/read') {
        if (!token.scopes.includes('storyboard:read')) {
          return res.json({
            jsonrpc: '2.0',
            id,
            error: { code: -32003, message: 'Token lacks storyboard:read scope.' },
          });
        }
        const uri = typeof body.params?.uri === 'string' ? body.params.uri : '';
        let sb: WorkspaceStoryboard | undefined;
        if (uri === 'vidcine://storyboards/active') {
          sb = ensureDefaultStoryboard();
        } else if (uri.startsWith('vidcine://storyboards/')) {
          sb = storyboardStore.get(uri.replace('vidcine://storyboards/', ''));
        }
        if (!sb) {
          return res.json({
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: `Resource "${uri}" not found.` },
          });
        }
        return res.json({
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(sb, null, 2),
              },
            ],
          },
        });
      }

      return res.json({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method "${method}" not implemented.` },
      });
    } catch (err: any) {
      recordActivity({
        timestamp: Date.now(),
        tokenId: token.id,
        tokenName: token.name,
        agentType: token.agentType,
        method,
        status: 'error',
        durationMs: Date.now() - started,
        summary: err?.message || 'Internal MCP server error',
      });
      return res.status(500).json({
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: err?.message || 'Internal server error.' },
      });
    }
  });

  // Connector Token Management Routes
  router.get('/connectors/tokens', (_req: Request, res: Response) => {
    const tokens = Array.from(tokenStore.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(toPublicToken);
    res.json({ tokens });
  });

  router.post('/connectors/tokens', (req: Request, res: Response) => {
    const name = clampString(req.body?.name, 64);
    if (!name) {
      return res.status(400).json({ error: 'Connector token name is required.' });
    }
    const rawAgent = String(req.body?.agentType || 'claude-code');
    const agentType: AgentType = (VALID_AGENTS as string[]).includes(rawAgent)
      ? (rawAgent as AgentType)
      : 'custom';

    const requestedScopes: ConnectorScope[] = Array.isArray(req.body?.scopes)
      ? req.body.scopes.filter((s: unknown): s is ConnectorScope =>
          VALID_SCOPES.includes(s as ConnectorScope),
        )
      : [...VALID_SCOPES];

    const scopes: ConnectorScope[] = requestedScopes.length > 0 ? requestedScopes : ['storyboard:read'];

    const secretBytes = crypto.randomBytes(28).toString('base64url');
    const rawToken = `vc_live_${secretBytes}`;
    const record: StoredConnectorToken = {
      id: crypto.randomUUID(),
      name,
      agentType,
      prefix: `${rawToken.slice(0, 14)}...`,
      tokenHash: sha256Hex(rawToken),
      scopes,
      createdAt: Date.now(),
      lastUsedAt: null,
      revokedAt: null,
    };

    const activeCount = Array.from(tokenStore.values()).filter((t) => t.revokedAt === null).length;
    if (activeCount >= 50) {
      return res.status(429).json({ error: 'Maximum of 50 active connector tokens reached. Revoke unused tokens first.' });
    }

    tokenStore.set(record.id, record);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json({
      token: toPublicToken(record),
      secret: rawToken,
    });
  });

  router.delete('/connectors/tokens/:id', (req: Request, res: Response) => {
    const target = tokenStore.get(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Connector token not found.' });
    }
    target.revokedAt = Date.now();
    return res.json({ token: toPublicToken(target) });
  });

  router.get('/connectors/activity', (_req: Request, res: Response) => {
    res.json({
      activity: activityLog,
      connectedStudioClients: sseClients.size,
      jobs: Array.from(renderJobStore.values()).sort((a, b) => b.createdAt - a.createdAt).slice(0, 20),
    });
  });

  // Live Studio Workspace Sync & SSE Event Stream
  router.get('/workspace/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`event: connected\ndata: ${JSON.stringify({ activeStoryboardId, connectedClients: sseClients.size })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  router.get('/workspace/active', (_req: Request, res: Response) => {
    res.json({
      storyboard: ensureDefaultStoryboard(),
      jobs: Array.from(renderJobStore.values()).sort((a, b) => b.createdAt - a.createdAt).slice(0, 15),
    });
  });

  router.put('/workspace/active', (req: Request, res: Response) => {
    const incoming = req.body ?? {};
    if (!incoming || !Array.isArray(incoming.beats)) {
      return res.status(400).json({ error: 'Workspace payload requires a beats array.' });
    }
    const existing = ensureDefaultStoryboard();
    const id = clampString(incoming.id, 64, existing.id);
    const updated: WorkspaceStoryboard = {
      id,
      title: clampString(incoming.title, 100, existing.title),
      aspectRatio: (VALID_AR as readonly string[]).includes(String(incoming.aspectRatio))
        ? (String(incoming.aspectRatio) as WorkspaceStoryboard['aspectRatio'])
        : existing.aspectRatio,
      stylePreset: clampString(incoming.stylePreset, 80, existing.stylePreset),
      mood: clampString(incoming.mood, 60, existing.mood),
      subtitleSettings: {
        ...existing.subtitleSettings,
        ...(incoming.subtitleSettings && typeof incoming.subtitleSettings === 'object'
          ? {
              enabled:
                typeof incoming.subtitleSettings.enabled === 'boolean'
                  ? incoming.subtitleSettings.enabled
                  : existing.subtitleSettings.enabled,
              fontFamily: clampString(
                incoming.subtitleSettings.fontFamily,
                60,
                existing.subtitleSettings.fontFamily,
              ),
              fontSize: Number.isFinite(Number(incoming.subtitleSettings.fontSize))
                ? Math.max(14, Math.min(48, Math.round(Number(incoming.subtitleSettings.fontSize))))
                : existing.subtitleSettings.fontSize,
              fontColor:
                typeof incoming.subtitleSettings.fontColor === 'string' &&
                /^#[0-9a-fA-F]{3,8}$/.test(incoming.subtitleSettings.fontColor.trim())
                  ? incoming.subtitleSettings.fontColor.trim()
                  : existing.subtitleSettings.fontColor,
              alignment: (VALID_ALIGN as readonly string[]).includes(String(incoming.subtitleSettings.alignment))
                ? (String(incoming.subtitleSettings.alignment) as WorkspaceSubtitleSettings['alignment'])
                : existing.subtitleSettings.alignment,
              verticalMargin: Number.isFinite(Number(incoming.subtitleSettings.verticalMargin))
                ? Math.max(4, Math.min(40, Math.round(Number(incoming.subtitleSettings.verticalMargin))))
                : existing.subtitleSettings.verticalMargin,
              viralPreset: (VALID_PRESETS as readonly string[]).includes(String(incoming.subtitleSettings.viralPreset))
                ? (String(incoming.subtitleSettings.viralPreset) as WorkspaceSubtitleSettings['viralPreset'])
                : existing.subtitleSettings.viralPreset,
            }
          : {}),
      },
      beats: incoming.beats.slice(0, 24).map((b: any, idx: number) => {
        const vo = clampString(b?.voiceover, 600, '');
        return {
          id: clampString(b?.id, 80, crypto.randomUUID()),
          title: clampString(b?.title, 80, `Shot ${idx + 1}`),
          location: clampString(b?.location, 80, ''),
          prompt: clampString(b?.prompt, 900, ''),
          voiceover: vo,
          subtitle: clampString(b?.subtitle, 600, cleanSubtitle(vo)),
          onScreenText: clampString(b?.onScreenText, 80, ''),
          cameraAngle: clampString(b?.cameraAngle, 60, ''),
          lighting: clampString(b?.lighting, 60, ''),
          duration: clampDuration(b?.duration),
          visualStyle: clampString(b?.visualStyle, 80, ''),
          status: b?.status === 'done' || b?.status === 'generating' ? b.status : 'idle',
          mediaId: typeof b?.mediaId === 'string' ? b.mediaId.slice(0, 120) : undefined,
          hasMedia: Boolean(b?.hasMedia),
          hideSubtitle: Boolean(b?.hideSubtitle),
        };
      }),
      updatedAt: Date.now(),
      updatedBy: 'VidCine Studio',
    };
    storyboardStore.set(id, updated);
    activeStoryboardId = id;
    res.json({ ok: true, storyboard: updated });
  });

  router.patch('/workspace/jobs/:jobId', (req: Request, res: Response) => {
    const job = renderJobStore.get(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Render job not found.' });
    }
    const { status, progress, completedCount, summary, error } = req.body ?? {};
    if (status === 'queued' || status === 'rendering' || status === 'completed' || status === 'failed') {
      job.status = status;
    }
    if (typeof progress === 'number' && Number.isFinite(progress)) {
      job.progress = Math.max(0, Math.min(100, Math.round(progress)));
    }
    if (typeof completedCount === 'number' && Number.isFinite(completedCount)) {
      job.completedCount = Math.max(0, Math.min(job.totalCount, Math.round(completedCount)));
    }
    if (typeof summary === 'string') job.summary = summary.slice(0, 240);
    if (typeof error === 'string') job.error = error.slice(0, 240);
    job.updatedAt = Date.now();
    broadcastWorkspaceEvent('render.updated', { job });
    return res.json({ job });
  });

  return router;
}
