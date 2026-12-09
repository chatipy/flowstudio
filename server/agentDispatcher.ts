import crypto from 'crypto';
import type { Request, Response, Router } from 'express';
import express from 'express';
import {
  cleanSubtitleText,
  generateLocalStoryboardBeats,
  generateWithLocalOllama,
  probeOllamaRuntime,
} from './localEngine';

export type DirectorTarget = 'offline-engine' | 'ollama-local' | 'antigravity' | 'claude' | 'codex' | 'grok';

export interface DirectorProviderStatus {
  id: DirectorTarget;
  name: string;
  vendor: string;
  mode: 'local-engine' | 'ollama-local' | 'mcp-handoff';
  ready: boolean;
  supportsMcpInbound: boolean;
  zeroApiKeys: true;
  defaultModel: string;
  description: string;
}

export interface AgentExecutionStep {
  id: string;
  label: string;
  status: 'completed' | 'info' | 'warning';
  detail: string;
  timestamp: number;
}

export interface DispatchedBeat {
  id: string;
  title: string;
  location: string;
  prompt: string;
  voiceover: string;
  subtitle: string;
  onScreenText: string;
  cameraAngle: string;
  lighting: string;
  duration: number;
}

function getSafeBaseUrl(req: Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    try {
      const parsed = new URL(process.env.APP_URL);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // fall through
    }
  }
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const protocol = rawProto === 'http' ? 'http' : 'https';
  const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
    .split(',')[0]
    .trim();
  const host = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost) ? rawHost : 'localhost:3000';
  return `${protocol}://${host}`;
}

export async function getAgentProvidersStatus(): Promise<DirectorProviderStatus[]> {
  const runtime = await probeOllamaRuntime();

  return [
    {
      id: 'offline-engine',
      name: 'Offline Local Director',
      vendor: 'VidCine Open Source',
      mode: 'local-engine',
      ready: true,
      supportsMcpInbound: true,
      zeroApiKeys: true,
      defaultModel: 'Deterministic Local Engine',
      description: 'Runs 100% locally and offline with zero API keys to plan multi-beat storyboards and synced voiceover subtitles.',
    },
    {
      id: 'ollama-local',
      name: 'Local Ollama Model',
      vendor: 'Open-Source Local LLM',
      mode: 'ollama-local',
      ready: runtime.ollamaReachable,
      supportsMcpInbound: true,
      zeroApiKeys: true,
      defaultModel: runtime.ollamaModel,
      description: runtime.ollamaReachable
        ? `Connected to local Ollama at ${runtime.ollamaBaseUrl} (${runtime.availableModels.length} local model(s) detected, zero API keys).`
        : `Optional local Ollama server on ${runtime.ollamaBaseUrl}. Falls back automatically to Offline Local Director when Ollama is not running.`,
    },
    {
      id: 'claude',
      name: 'Claude Code',
      vendor: 'Anthropic (via MCP)',
      mode: 'mcp-handoff',
      ready: true,
      supportsMcpInbound: true,
      zeroApiKeys: true,
      defaultModel: 'Inbound MCP + CLI Handoff',
      description: 'Connects directly into VidCine via Streamable HTTP MCP using your Claude Code session—zero API keys needed in VidCine.',
    },
    {
      id: 'antigravity',
      name: 'Antigravity Agent',
      vendor: 'Google (via MCP)',
      mode: 'mcp-handoff',
      ready: true,
      supportsMcpInbound: true,
      zeroApiKeys: true,
      defaultModel: 'Inbound MCP + Agent Handoff',
      description: 'Connects directly into VidCine as a remote MCP tool so Antigravity builds storyboards and triggers live video renders without keys.',
    },
    {
      id: 'codex',
      name: 'OpenAI Codex',
      vendor: 'OpenAI (via MCP)',
      mode: 'mcp-handoff',
      ready: true,
      supportsMcpInbound: true,
      zeroApiKeys: true,
      defaultModel: 'Inbound MCP + TOML Plugin',
      description: 'Connects via `~/.codex/config.toml` MCP server configuration and runs VidCine storyboard tools with zero API keys.',
    },
    {
      id: 'grok',
      name: 'Grok',
      vendor: 'xAI (via MCP)',
      mode: 'mcp-handoff',
      ready: true,
      supportsMcpInbound: true,
      zeroApiKeys: true,
      defaultModel: 'Inbound MCP Client',
      description: 'Connects over Streamable HTTP MCP or runs one-click structured handoff prompts—zero API keys stored in VidCine.',
    },
  ];
}

function buildOllamaPrompt(params: {
  concept: string;
  stylePreset: string;
  aspectRatio: string;
  beatCount: number;
  category: string;
  format: string;
  voiceTone: string;
}): string {
  return `You are an expert video storyboard director.
Create a ${params.beatCount}-beat video storyboard for:
"${params.concept}"

Category: ${params.category}
Format: ${params.format}
Visual Style: ${params.stylePreset}
Aspect Ratio: ${params.aspectRatio}
Narrator Tone: ${params.voiceTone}

Return ONLY a valid JSON array of exactly ${params.beatCount} scene objects with keys:
- title (short uppercase 2-5 word beat title)
- location (short uppercase set location)
- prompt (vivid detailed visual generation prompt in ${params.stylePreset} style)
- voiceover (literal spoken narration sentence)
- onScreenText (2-4 word uppercase callout)
- cameraAngle (e.g., Establishing Wide Shot, Medium Shot, Close-Up)
- lighting (e.g., Golden Hour Sun, Dramatic Rim Lighting, Natural Daylight)
- duration (integer: 4, 6, or 8)`;
}

function parseOllamaScenes(rawText: string, fallbackConcept: string, stylePreset: string): DispatchedBeat[] | null {
  try {
    const jsonBlock = rawText.match(/```json\s*([\s\S]*?)\s*```/)?.[1] || rawText.match(/\[[\s\S]*\]/)?.[0];
    if (!jsonBlock) return null;
    const parsed = JSON.parse(jsonBlock);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.slice(0, 12).map((item: Record<string, unknown>, idx: number) => {
      const vo = typeof item.voiceover === 'string' ? item.voiceover.trim().slice(0, 600) : '';
      const durRaw = Number(item.duration);
      const duration = Number.isFinite(durRaw) ? Math.max(4, Math.min(10, Math.round(durRaw))) : 6;
      return {
        id: crypto.randomUUID(),
        title: String(item.title || `SCENE BEAT ${idx + 1}`).trim().slice(0, 80).toUpperCase(),
        location: String(item.location || 'STUDIO SET').trim().slice(0, 80).toUpperCase(),
        prompt: String(item.prompt || `${stylePreset} visual of ${fallbackConcept}`).trim().slice(0, 900),
        voiceover: vo,
        subtitle: cleanSubtitleText(vo),
        onScreenText: String(item.onScreenText || '').trim().slice(0, 80).toUpperCase(),
        cameraAngle: String(item.cameraAngle || 'Medium Shot').trim().slice(0, 60),
        lighting: String(item.lighting || 'Natural Daylight').trim().slice(0, 60),
        duration,
      };
    });
  } catch {
    return null;
  }
}

function buildMcpHandoffPrompt(params: {
  providerName: string;
  concept: string;
  stylePreset: string;
  aspectRatio: string;
  beatCount: number;
  category: string;
  voiceTone: string;
  baseUrl: string;
}): string {
  return `Use the connected VidCine Flow Studio MCP server (${params.baseUrl}/api/mcp) — zero API keys required — to create and render this video:
1. Call vidcine_create_storyboard with:
   - title: "${params.concept.slice(0, 48)}"
   - concept: "${params.concept}"
   - stylePreset: "${params.stylePreset}"
   - aspectRatio: "${params.aspectRatio}"
   - beatCount: ${params.beatCount}
2. Refine each beat's visual prompt and ${params.voiceTone} voiceover with vidcine_update_beat for a ${params.category} cut.
3. Call vidcine_render_storyboard with enableSubtitles: true to generate video slides with overlaid voiceover subtitles.`;
}

export function createAgentDispatcherRouter(): Router {
  const router = express.Router();

  router.get('/agents/providers', async (_req: Request, res: Response) => {
    const providers = await getAgentProvidersStatus();
    res.json({
      providers,
      zeroApiKeys: true,
      license: 'MIT',
    });
  });

  router.post('/agents/dispatch', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const rawProvider = String(body.provider || 'offline-engine').trim();
    const provider: DirectorTarget =
      rawProvider === 'gemini'
        ? 'offline-engine'
        : (['offline-engine', 'ollama-local', 'antigravity', 'claude', 'codex', 'grok'].includes(rawProvider)
            ? (rawProvider as DirectorTarget)
            : 'offline-engine');

    const concept = typeof body.concept === 'string' ? body.concept.trim().slice(0, 2000) : '';
    const stylePreset =
      typeof body.stylePreset === 'string' ? body.stylePreset.trim().slice(0, 80) : 'Cinematic Realistic';
    const aspectRatio = typeof body.aspectRatio === 'string' ? body.aspectRatio.trim().slice(0, 10) : '16:9';
    const beatCount = Math.max(3, Math.min(12, Number(body.beatCount) || 5));
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 60) : 'Documentary';
    const format = typeof body.format === 'string' ? body.format.trim().slice(0, 60) : 'Viral Short (Hook-Payoff)';
    const voiceTone = typeof body.voiceTone === 'string' ? body.voiceTone.trim().slice(0, 60) : 'Deep & Authoritative';

    if (!concept) {
      return res.status(400).json({ error: 'Provide a concept or script brief before running the director.' });
    }

    const baseUrl = getSafeBaseUrl(req);
    const providers = await getAgentProvidersStatus();
    const providerMeta = providers.find((p) => p.id === provider) || providers[0];

    const steps: AgentExecutionStep[] = [];
    const pushStep = (label: string, detail: string, status: AgentExecutionStep['status'] = 'completed') => {
      steps.push({ id: crypto.randomUUID(), label, detail, status, timestamp: Date.now() });
    };

    // External agents (Claude Code, Antigravity, Codex, Grok): Zero-API-key MCP handoff prompt
    if (providerMeta.mode === 'mcp-handoff') {
      const handoffPrompt = buildMcpHandoffPrompt({
        providerName: providerMeta.name,
        concept,
        stylePreset,
        aspectRatio,
        beatCount,
        category,
        voiceTone,
        baseUrl,
      });
      pushStep(
        `Prepared ${providerMeta.name} MCP handoff`,
        'Zero API keys required. Paste this task prompt in your connected agent session to build and render directly inside VidCine.',
        'info',
      );
      return res.json({
        provider,
        providerName: providerMeta.name,
        mode: 'mcp_handoff',
        zeroApiKeys: true,
        steps,
        scenes: [],
        summary: `Copy this MCP prompt into ${providerMeta.name} — no cloud API keys needed.`,
        handoffPrompt,
      });
    }

    // Optional local Ollama runtime (zero API keys, loopback-only) with automatic offline fallback
    if (provider === 'ollama-local') {
      pushStep('Querying local Ollama runtime', `Model: ${providerMeta.defaultModel} (loopback only, zero API keys).`);
      const ollamaRaw = await generateWithLocalOllama(
        buildOllamaPrompt({ concept, stylePreset, aspectRatio, beatCount, category, format, voiceTone }),
      );
      const parsed = ollamaRaw ? parseOllamaScenes(ollamaRaw, concept, stylePreset) : null;
      if (parsed && parsed.length > 0) {
        pushStep('Local Ollama storyboard ready', `Synthesized ${parsed.length} beats with synced voiceover subtitles.`);
        return res.json({
          provider,
          providerName: `Local Ollama (${providerMeta.defaultModel})`,
          mode: 'direct',
          zeroApiKeys: true,
          steps,
          scenes: parsed,
          summary: `Local Ollama generated ${parsed.length} storyboard beats with zero API keys.`,
        });
      }
      pushStep(
        'Local Ollama unavailable — switched to Offline Local Engine',
        'Start Ollama locally (`ollama serve`) for local LLM scripting, or continue instantly with the built-in offline engine.',
        'info',
      );
    }

    // Default 100% Offline Local Engine
    pushStep('Offline Local Director initialized', `Choreographing ${beatCount} beats in ${stylePreset} (${aspectRatio}).`);
    const scenes = generateLocalStoryboardBeats({
      concept,
      beatCount,
      stylePreset,
      aspectRatio,
      category,
      voiceTone,
    });
    pushStep('Voiceover subtitles synchronized', `Prepared ${scenes.length} storyboard beats ready for canvas video rendering.`);

    return res.json({
      provider: 'offline-engine',
      providerName: 'Offline Local Director',
      mode: 'direct',
      zeroApiKeys: true,
      steps,
      scenes,
      summary: `Offline Local Director generated ${scenes.length} storyboard beats with zero API keys.`,
    });
  });

  return router;
}
