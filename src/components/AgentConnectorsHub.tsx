import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { VideoProject, Slide, AspectRatioType } from '../types';
import { STYLE_PRESETS } from '../constants';
import { generateSubtitleFromVoiceover } from '../utils/SubtitleEngine';
import { getFullBaseUrl, withBasePath } from '../utils/basePath';

export type AgentType = 'claude-code' | 'antigravity' | 'codex' | 'grok' | 'custom';
export type ConnectorScope = 'storyboard:read' | 'storyboard:write' | 'video:render';
export type DirectorTarget = 'offline-engine' | 'ollama-local' | 'claude' | 'antigravity' | 'codex' | 'grok';

interface PublicConnectorToken {
  id: string;
  name: string;
  agentType: AgentType;
  prefix: string;
  scopes: ConnectorScope[];
  createdAt: number;
  lastUsedAt: number | null;
  revokedAt: number | null;
}

interface McpActivityEntry {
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

interface RenderJobRecord {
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

interface DirectorProviderStatus {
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

interface LocalRuntimeStatus {
  mode: 'offline-engine' | 'ollama-local';
  enginePreference: 'offline-engine' | 'ollama-local';
  ollamaBaseUrl: string;
  ollamaModel: string;
  ollamaReachable: boolean;
  availableModels: string[];
  zeroApiKeys: true;
  license: 'MIT';
  checkedAt: number;
}

interface McpToolManifestItem {
  name: string;
  description: string;
  requiredScope: ConnectorScope;
  inputSchema: Record<string, unknown>;
}

interface McpManifest {
  name: string;
  displayName: string;
  version: string;
  protocolVersion: string;
  transport: string;
  endpoint: string;
  tools: McpToolManifestItem[];
}

interface AgentExecutionStep {
  id: string;
  label: string;
  status: 'completed' | 'info' | 'warning';
  detail: string;
  timestamp: number;
}

interface AgentConnectorsHubProps {
  isOpen: boolean;
  onClose: () => void;
  project: VideoProject;
  onLoadProject: (project: VideoProject) => void;
  onTriggerRenderSlides?: (beatIds?: string[]) => void;
  liveConnected: boolean;
}

type HubSection = 'overview' | 'setup' | 'tokens' | 'opensource' | 'playground';

const SECTIONS: Array<{ id: HubSection; label: string; icon: string }> = [
  { id: 'overview', label: 'Overview & Agents', icon: 'hub' },
  { id: 'setup', label: 'MCP Setup', icon: 'extension' },
  { id: 'tokens', label: 'Local Access Tokens', icon: 'key' },
  { id: 'opensource', label: 'Open Source & Runtime', icon: 'code' },
  { id: 'playground', label: 'Live Playground & Log', icon: 'terminal' },
];

const AGENT_OPTIONS: Array<{ id: AgentType; label: string }> = [
  { id: 'claude-code', label: 'Claude Code' },
  { id: 'antigravity', label: 'Antigravity' },
  { id: 'codex', label: 'OpenAI Codex' },
  { id: 'grok', label: 'Grok' },
  { id: 'custom', label: 'Custom MCP Client' },
];

const SCOPE_OPTIONS: Array<{ id: ConnectorScope; label: string; desc: string }> = [
  { id: 'storyboard:read', label: 'Read Storyboards', desc: 'Inspect projects, beats, voiceovers, render status, and SRT' },
  { id: 'storyboard:write', label: 'Write Storyboards', desc: 'Create storyboards, add/edit/delete beats, update subtitles' },
  { id: 'video:render', label: 'Render Video', desc: 'Trigger beat-level and full storyboard video rendering' },
];

const PLAYGROUND_PRESETS: Array<{
  id: string;
  label: string;
  method: string;
  toolName?: string;
  args: Record<string, unknown>;
}> = [
  { id: 'tools_list', label: 'tools/list', method: 'tools/list', args: {} },
  { id: 'get_sb', label: 'vidcine_get_storyboard', method: 'tools/call', toolName: 'vidcine_get_storyboard', args: {} },
  {
    id: 'create_sb',
    label: 'vidcine_create_storyboard',
    method: 'tools/call',
    toolName: 'vidcine_create_storyboard',
    args: {
      title: 'Open-Source Launch Teaser',
      concept: 'A cinematic 3-shot reveal of an open-source solar observatory waking up at dawn',
      aspectRatio: '16:9',
      stylePreset: 'Cinematic Realistic',
      beatCount: 3,
    },
  },
  {
    id: 'add_beat',
    label: 'vidcine_add_beat',
    method: 'tools/call',
    toolName: 'vidcine_add_beat',
    args: {
      title: 'FINAL PAYOFF REVEAL',
      location: 'ORBITAL DECK',
      prompt: 'Sweeping anamorphic pull-back revealing the illuminated horizon at sunrise',
      voiceover: 'Built locally with zero API keys. Directed by you.',
      onScreenText: 'ZERO API KEYS',
      duration: 6,
    },
  },
  {
    id: 'render_sb',
    label: 'vidcine_render_storyboard',
    method: 'tools/call',
    toolName: 'vidcine_render_storyboard',
    args: { enableSubtitles: true },
  },
  {
    id: 'render_status',
    label: 'vidcine_get_render_status',
    method: 'tools/call',
    toolName: 'vidcine_get_render_status',
    args: {},
  },
  {
    id: 'export_srt',
    label: 'vidcine_export_srt',
    method: 'tools/call',
    toolName: 'vidcine_export_srt',
    args: {},
  },
];

function formatTimestamp(ts: number | null): string {
  if (!ts) return 'Never';
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function downloadTextFile(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const AgentConnectorsHub: React.FC<AgentConnectorsHubProps> = ({
  isOpen,
  onClose,
  project,
  onLoadProject,
  liveConnected,
}) => {
  const [section, setSection] = useState<HubSection>('overview');
  const [manifest, setManifest] = useState<McpManifest | null>(null);
  const [providers, setProviders] = useState<DirectorProviderStatus[]>([]);
  const [runtime, setRuntime] = useState<LocalRuntimeStatus | null>(null);
  const [tokens, setTokens] = useState<PublicConnectorToken[]>([]);
  const [activity, setActivity] = useState<McpActivityEntry[]>([]);
  const [jobs, setJobs] = useState<RenderJobRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Ephemeral in-memory newly minted local MCP token (never persisted to localStorage)
  const [revealedSecret, setRevealedSecret] = useState<{ token: PublicConnectorToken; secret: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Token creation form
  const [newTokenName, setNewTokenName] = useState('');
  const [newTokenAgent, setNewTokenAgent] = useState<AgentType>('claude-code');
  const [newTokenScopes, setNewTokenScopes] = useState<ConnectorScope[]>([
    'storyboard:read',
    'storyboard:write',
    'video:render',
  ]);
  const [creatingToken, setCreatingToken] = useState(false);

  // MCP Setup tab state
  const [setupAgent, setSetupAgent] = useState<AgentType>('claude-code');
  const [setupEndpointMode, setSetupEndpointMode] = useState<'current' | 'localhost'>('current');
  const [includeLiveTokenInJson, setIncludeLiveTokenInJson] = useState(true);
  const [quickMinting, setQuickMinting] = useState(false);
  const [toolSearch, setToolSearch] = useState('');

  // Open Source & Local Runtime state
  const [enginePreference, setEnginePreference] = useState<'offline-engine' | 'ollama-local'>('offline-engine');
  const [ollamaUrlInput, setOllamaUrlInput] = useState('http://127.0.0.1:11434');
  const [ollamaModelInput, setOllamaModelInput] = useState('llama3.2');
  const [savingRuntime, setSavingRuntime] = useState(false);
  const [runtimeFeedback, setRuntimeFeedback] = useState<string | null>(null);

  // Zero-Key Director / MCP Handoff Generator state
  const [directorTarget, setDirectorTarget] = useState<DirectorTarget>('offline-engine');
  const [directorConcept, setDirectorConcept] = useState('');
  const [directorStyle, setDirectorStyle] = useState(project.stylePreset || 'Cinematic Realistic');
  const [directorAspectRatio, setDirectorAspectRatio] = useState<AspectRatioType>(project.aspectRatio || '16:9');
  const [directorBeats, setDirectorBeats] = useState(4);
  const [runningDirector, setRunningDirector] = useState(false);
  const [directorSteps, setDirectorSteps] = useState<AgentExecutionStep[]>([]);
  const [directorHandoff, setDirectorHandoff] = useState<string | null>(null);
  const [directorScenes, setDirectorScenes] = useState<any[]>([]);
  const [directorSummary, setDirectorSummary] = useState<string | null>(null);

  // Live Playground state
  const [playgroundToken, setPlaygroundToken] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState('tools_list');
  const [playgroundArgsJson, setPlaygroundArgsJson] = useState('{}');
  const [playgroundRunning, setPlaygroundRunning] = useState(false);
  const [playgroundResponse, setPlaygroundResponse] = useState<{ status: number; body: string } | null>(null);
  const [activityFilter, setActivityFilter] = useState<'all' | 'ok' | 'error' | 'denied'>('all');

  const refreshHubData = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [mRes, pRes, rRes, tRes, aRes] = await Promise.all([
        fetch(withBasePath('/api/mcp/manifest')),
        fetch(withBasePath('/api/agents/providers')),
        fetch(withBasePath('/api/runtime/status')),
        fetch(withBasePath('/api/connectors/tokens')),
        fetch(withBasePath('/api/connectors/activity')),
      ]);
      if (mRes.ok) setManifest(await mRes.json());
      if (pRes.ok) {
        const pData = await pRes.json();
        setProviders(Array.isArray(pData.providers) ? pData.providers : []);
      }
      if (rRes.ok) {
        const rData: LocalRuntimeStatus = await rRes.json();
        setRuntime(rData);
        setEnginePreference(rData.enginePreference);
        setOllamaUrlInput(rData.ollamaBaseUrl);
        setOllamaModelInput(rData.ollamaModel);
      }
      if (tRes.ok) {
        const tData = await tRes.json();
        setTokens(Array.isArray(tData.tokens) ? tData.tokens : []);
      }
      if (aRes.ok) {
        const aData = await aRes.json();
        setActivity(Array.isArray(aData.activity) ? aData.activity : []);
        setJobs(Array.isArray(aData.jobs) ? aData.jobs : []);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to load connector hub data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      refreshHubData();
    }
  }, [isOpen, refreshHubData]);

  const mcpEndpoint = useMemo(() => {
    if (typeof window !== 'undefined') return `${getFullBaseUrl()}/api/mcp`;
    if (manifest?.endpoint) return manifest.endpoint;
    return 'https://vidcine.com/flowstudio/api/mcp';
  }, [manifest]);

  const copyText = (id: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const toggleScope = (scope: ConnectorScope) => {
    setNewTokenScopes((prev) =>
      prev.includes(scope) ? (prev.length > 1 ? prev.filter((s) => s !== scope) : prev) : [...prev, scope],
    );
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTokenName.trim();
    if (!trimmed) {
      setErrorBanner('Enter a descriptive token name (for example, "Claude Code Local").');
      return;
    }
    setCreatingToken(true);
    setErrorBanner(null);
    try {
      const res = await fetch(withBasePath('/api/connectors/tokens'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          agentType: newTokenAgent,
          scopes: newTokenScopes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not mint local connector token.');
      setRevealedSecret({ token: data.token, secret: data.secret });
      setPlaygroundToken(data.secret);
      setNewTokenName('');
      await refreshHubData();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Token creation failed.');
    } finally {
      setCreatingToken(false);
    }
  };

  const handleRevokeToken = async (id: string) => {
    setErrorBanner(null);
    try {
      const res = await fetch(withBasePath(`/api/connectors/tokens/${encodeURIComponent(id)}`), { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to revoke token.');
      if (revealedSecret?.token.id === id) setRevealedSecret(null);
      await refreshHubData();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Could not revoke token.');
    }
  };

  const handleSaveRuntime = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRuntime(true);
    setRuntimeFeedback(null);
    setErrorBanner(null);
    try {
      const res = await fetch(withBasePath('/api/runtime/config'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enginePreference,
          ollamaBaseUrl: ollamaUrlInput.trim(),
          ollamaModel: ollamaModelInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not update local runtime configuration.');
      }
      setRuntime(data);
      setRuntimeFeedback(
        data.ollamaReachable
          ? `Connected to local Ollama at ${data.ollamaBaseUrl} (${data.availableModels.length} model(s) ready, zero API keys).`
          : `Saved. Local Ollama was not detected on ${data.ollamaBaseUrl}, so VidCine will seamlessly use the Offline Local Director.`,
      );
      await refreshHubData();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Could not update local runtime.');
    } finally {
      setSavingRuntime(false);
    }
  };

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = PLAYGROUND_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setPlaygroundArgsJson(JSON.stringify(preset.args, null, 2));
    }
  };

  const handleRunPlayground = async () => {
    const tokenVal = playgroundToken.trim();
    if (!tokenVal) {
      setErrorBanner('Mint a local access token in "Local Access Tokens" or paste one here to test /api/mcp.');
      return;
    }
    const preset = PLAYGROUND_PRESETS.find((p) => p.id === selectedPresetId) || PLAYGROUND_PRESETS[0];
    let parsedArgs: Record<string, unknown> = {};
    try {
      parsedArgs = playgroundArgsJson.trim() ? JSON.parse(playgroundArgsJson) : {};
    } catch {
      setErrorBanner('Tool arguments must be valid JSON.');
      return;
    }

    setPlaygroundRunning(true);
    setErrorBanner(null);
    setPlaygroundResponse(null);
    try {
      const rpcBody =
        preset.method === 'tools/call'
          ? {
              jsonrpc: '2.0',
              id: Date.now(),
              method: 'tools/call',
              params: { name: preset.toolName, arguments: parsedArgs },
            }
          : {
              jsonrpc: '2.0',
              id: Date.now(),
              method: preset.method,
            };

      const res = await fetch(withBasePath('/api/mcp'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenVal}`,
        },
        body: JSON.stringify(rpcBody),
      });
      const text = await res.text();
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // leave raw
      }
      setPlaygroundResponse({ status: res.status, body: formatted });
      await refreshHubData();
    } catch (err: any) {
      setErrorBanner(err?.message || 'MCP request failed.');
    } finally {
      setPlaygroundRunning(false);
    }
  };

  const handleRunDirector = async (e: React.FormEvent) => {
    e.preventDefault();
    const concept = directorConcept.trim();
    if (!concept) {
      setErrorBanner('Enter a video concept or script brief to generate beats or an MCP handoff prompt.');
      return;
    }
    setRunningDirector(true);
    setErrorBanner(null);
    setDirectorSteps([]);
    setDirectorHandoff(null);
    setDirectorScenes([]);
    setDirectorSummary(null);

    try {
      const res = await fetch(withBasePath('/api/agents/dispatch'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: directorTarget,
          concept,
          stylePreset: directorStyle,
          aspectRatio: directorAspectRatio,
          beatCount: directorBeats,
          category: 'Documentary',
          format: 'Viral Short (Hook-Payoff)',
          voiceTone: 'Deep & Authoritative',
        }),
      });
      const data = await res.json();
      setDirectorSteps(Array.isArray(data.steps) ? data.steps : []);
      if (data.summary) setDirectorSummary(data.summary);
      if (data.handoffPrompt) setDirectorHandoff(data.handoffPrompt);
      if (Array.isArray(data.scenes)) setDirectorScenes(data.scenes);
      if (!res.ok && data.error) {
        setErrorBanner(data.error);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Director run failed.');
    } finally {
      setRunningDirector(false);
    }
  };

  const handleApplyDirectorScenes = () => {
    if (directorScenes.length === 0) return;
    const slides: Slide[] = directorScenes.map((s: any, idx: number) => ({
      id: s.id || crypto.randomUUID(),
      title: String(s.title || `Beat ${idx + 1}`),
      prompt: String(s.prompt || ''),
      voiceover: String(s.voiceover || ''),
      subtitle: typeof s.subtitle === 'string' && s.subtitle.trim()
        ? s.subtitle.trim()
        : generateSubtitleFromVoiceover(String(s.voiceover || '')),
      duration: Math.max(4, Math.min(10, Number(s.duration) || 6)),
      visualStyle: directorStyle,
      cameraAngle: s.cameraAngle || 'Medium Shot',
      lighting: s.lighting || 'Natural Daylight',
      filter: 'none',
      transition: 'fade',
      transitionDuration: 0.4,
      sfx: 'none',
      sfxTriggerTime: 0,
      status: 'idle',
      textOverlays: s.onScreenText
        ? [
            {
              id: crypto.randomUUID(),
              text: String(s.onScreenText),
              x: 50,
              y: 16,
              fontSize: 40,
              color: '#ffffff',
              animation: 'pop',
            },
          ]
        : [],
    }));

    onLoadProject({
      ...project,
      title: directorConcept.trim().slice(0, 44) || 'Open-Source Storyboard',
      aspectRatio: directorAspectRatio,
      stylePreset: directorStyle,
      productionModel: 'VidCine Local Open-Source Engine',
      subtitleSettings: {
        ...(project.subtitleSettings || {
          enabled: true,
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 22,
          fontColor: '#ffffff',
          alignment: 'center' as const,
          verticalMargin: 10,
          viralPreset: 'bold_impact' as const,
        }),
        enabled: true,
      },
      slides,
    });
    onClose();
  };

  const activeTokens = useMemo(() => tokens.filter((t) => t.revokedAt === null), [tokens]);

  const filteredTools = useMemo(() => {
    const tools = manifest?.tools || [];
    const q = toolSearch.trim().toLowerCase();
    if (!q) return tools;
    return tools.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.requiredScope.toLowerCase().includes(q),
    );
  }, [manifest, toolSearch]);

  const filteredActivity = useMemo(() => {
    if (activityFilter === 'all') return activity;
    return activity.filter((a) => a.status === activityFilter);
  }, [activity, activityFilter]);

  const activeSetupEndpoint =
    setupEndpointMode === 'localhost' ? 'http://localhost:3000/api/mcp' : mcpEndpoint;
  const activeManifestEndpoint = activeSetupEndpoint.replace(/\/api\/mcp$/, '/api/mcp/manifest');

  const tokenPlaceholder =
    includeLiveTokenInJson && revealedSecret?.secret
      ? revealedSecret.secret
      : 'YOUR_VIDCINE_LOCAL_TOKEN';

  const handleQuickMintForSetup = async () => {
    const agentLabel = AGENT_OPTIONS.find((a) => a.id === setupAgent)?.label || 'MCP Agent';
    setQuickMinting(true);
    setErrorBanner(null);
    try {
      const res = await fetch(withBasePath('/api/connectors/tokens'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${agentLabel} Local Setup`,
          agentType: setupAgent,
          scopes: ['storyboard:read', 'storyboard:write', 'video:render'],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not mint local connector token.');
      setRevealedSecret({ token: data.token, secret: data.secret });
      setPlaygroundToken(data.secret);
      setIncludeLiveTokenInJson(true);
      await refreshHubData();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Could not generate local token.');
    } finally {
      setQuickMinting(false);
    }
  };

  const setupConfig = useMemo(() => {
    const universalJson = JSON.stringify(
      {
        mcpServers: {
          'vidcine-flow-studio': {
            type: 'http',
            transport: 'streamable-http',
            url: activeSetupEndpoint,
            headers: {
              Authorization: `Bearer ${tokenPlaceholder}`,
            },
          },
        },
      },
      null,
      2,
    );

    if (setupAgent === 'claude-code') {
      const jsonTemplate = JSON.stringify(
        {
          mcpServers: {
            'vidcine-flow-studio': {
              type: 'http',
              url: activeSetupEndpoint,
              headers: {
                Authorization: `Bearer ${tokenPlaceholder}`,
              },
            },
          },
        },
        null,
        2,
      );
      return {
        agentName: 'Claude Code',
        jsonFilename: '.mcp.json',
        savePath: 'Project root (.mcp.json) or ~/.claude.json',
        jsonTemplate,
        cliLabel: 'Or add directly via Claude Code CLI',
        cliCommand: `claude mcp add --transport http vidcine "${activeSetupEndpoint}" --header "Authorization: Bearer ${tokenPlaceholder}"`,
        verifyPrompt:
          'Use the vidcine-flow-studio MCP server to create a 4-beat Cinematic Realistic storyboard about "How open-source cinema tools work", refine the voiceovers, and call vidcine_render_storyboard with enableSubtitles: true.',
        steps: [
          {
            num: '01.',
            title: 'Mint a local scoped token',
            detail:
              'Generate a VidCine bearer token with storyboard:read, storyboard:write, and video:render scopes. No Anthropic or cloud API keys are needed inside VidCine.',
          },
          {
            num: '02.',
            title: 'Save the pre-configured .mcp.json file',
            detail:
              'Download or copy the JSON file below and save it as .mcp.json in the folder where you launch Claude Code (or run the one-line CLI command).',
          },
          {
            num: '03.',
            title: 'Approve the MCP server in Claude Code',
            detail:
              'Run `claude` in your terminal and confirm `vidcine-flow-studio` appears when you run `/mcp`. Keep VidCine Flow Studio open in your browser for live video rendering.',
          },
          {
            num: '04.',
            title: 'Generate and render your first video',
            detail:
              'Paste the starter prompt below in Claude Code—new beats and timed voiceover subtitles stream straight into your Storyboard Canvas in real time.',
          },
        ],
      };
    }

    if (setupAgent === 'antigravity') {
      const jsonTemplate = JSON.stringify(
        {
          mcpServers: {
            'vidcine-flow-studio': {
              transport: 'streamable-http',
              url: activeSetupEndpoint,
              manifest: activeManifestEndpoint,
              headers: {
                Authorization: `Bearer ${tokenPlaceholder}`,
              },
            },
          },
        },
        null,
        2,
      );
      return {
        agentName: 'Antigravity',
        jsonFilename: 'antigravity-vidcine.mcp.json',
        savePath: 'Antigravity MCP Servers settings (mcp_config.json)',
        jsonTemplate,
        cliLabel: 'Remote MCP Endpoint & Discovery Manifest',
        cliCommand: `Endpoint: ${activeSetupEndpoint}\nManifest: ${activeManifestEndpoint}`,
        verifyPrompt:
          'Connect to vidcine-flow-studio via MCP, call vidcine_create_storyboard with a 5-beat 9:16 Stickman Animation explainer, and trigger vidcine_render_storyboard with enableSubtitles: true.',
        steps: [
          {
            num: '01.',
            title: 'Mint a local scoped token',
            detail:
              'Create a local bearer token below so Antigravity can authenticate to VidCine with zero cloud API keys.',
          },
          {
            num: '02.',
            title: 'Import the pre-configured JSON file',
            detail:
              'Open Antigravity MCP Server settings (Manage MCP Servers → View raw config) and merge or import the JSON template below.',
          },
          {
            num: '03.',
            title: 'Refresh Antigravity MCP tools',
            detail:
              'Reload MCP servers in Antigravity and verify that all 11 `vidcine_*` storyboard, subtitle, and render tools are listed.',
          },
          {
            num: '04.',
            title: 'Direct a storyboard from Antigravity',
            detail:
              'Ask Antigravity to plan beats, edit narration, export .SRT captions, or queue live browser video rendering.',
          },
        ],
      };
    }

    if (setupAgent === 'codex') {
      const jsonTemplate = JSON.stringify(
        {
          mcpServers: {
            vidcine_flow_studio: {
              transport: 'streamable-http',
              url: activeSetupEndpoint,
              bearerTokenEnvVar: 'VIDCINE_CONNECTOR_TOKEN',
              headers: {
                Authorization: `Bearer ${tokenPlaceholder}`,
              },
            },
          },
        },
        null,
        2,
      );
      return {
        agentName: 'OpenAI Codex',
        jsonFilename: 'codex-vidcine.mcp.json',
        savePath: 'JSON template (codex-vidcine.mcp.json) + ~/.codex/config.toml',
        jsonTemplate,
        cliLabel: '~/.codex/config.toml & Shell Export for Codex CLI',
        cliCommand: `# Add to ~/.codex/config.toml:\n[mcp_servers.vidcine_flow_studio]\nurl = "${activeSetupEndpoint}"\nbearer_token_env_var = "VIDCINE_CONNECTOR_TOKEN"\n\n# Export your local token before running Codex:\nexport VIDCINE_CONNECTOR_TOKEN="${tokenPlaceholder}"`,
        verifyPrompt:
          'Using the vidcine_flow_studio MCP server, create a 4-beat Stone Fresco / Bas-Relief Mural storyboard about ancient architecture and run vidcine_render_storyboard.',
        steps: [
          {
            num: '01.',
            title: 'Mint a local scoped token',
            detail:
              'Mint a local bearer token below—Codex uses its own session while VidCine stays 100% free of OpenAI API keys.',
          },
          {
            num: '02.',
            title: 'Download the JSON template or add the TOML block',
            detail:
              'Use the pre-configured JSON file for JSON-based MCP wrappers, or paste the 3-line `[mcp_servers.vidcine_flow_studio]` block into `~/.codex/config.toml`.',
          },
          {
            num: '03.',
            title: 'Export VIDCINE_CONNECTOR_TOKEN in your shell',
            detail:
              'Run the export command in the terminal where you launch `codex` so Codex sends your local bearer header automatically.',
          },
          {
            num: '04.',
            title: 'Build and render storyboards from Codex',
            detail:
              'Run the verification prompt below and watch Codex populate beats and launch live canvas rendering in VidCine.',
          },
        ],
      };
    }

    if (setupAgent === 'grok') {
      const jsonTemplate = JSON.stringify(
        {
          mcpServers: {
            'vidcine-flow-studio': {
              protocol: 'mcp-jsonrpc-2.0',
              transport: 'streamable-http',
              url: activeSetupEndpoint,
              manifest: activeManifestEndpoint,
              headers: {
                Authorization: `Bearer ${tokenPlaceholder}`,
              },
            },
          },
        },
        null,
        2,
      );
      return {
        agentName: 'Grok',
        jsonFilename: 'grok-vidcine.mcp.json',
        savePath: 'Grok MCP Client / Local Agent Bridge config JSON',
        jsonTemplate,
        cliLabel: 'Quick cURL Handshake Test (tools/list)',
        cliCommand: `curl -X POST "${activeSetupEndpoint}" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer ${tokenPlaceholder}" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
        verifyPrompt:
          'Call vidcine_create_storyboard on vidcine-flow-studio for a 4-beat viral tech explainer, tune subtitle settings to bold_impact, and trigger vidcine_render_storyboard.',
        steps: [
          {
            num: '01.',
            title: 'Mint a local scoped token',
            detail:
              'Generate a scoped local token below—no xAI API key is ever required or stored inside VidCine.',
          },
          {
            num: '02.',
            title: 'Load the pre-configured JSON file into your Grok MCP client',
            detail:
              'Download `grok-vidcine.mcp.json` or copy the JSON template into your local Grok CLI / MCP bridge configuration.',
          },
          {
            num: '03.',
            title: 'Verify the Streamable HTTP handshake',
            detail:
              'Run the cURL `tools/list` command below (or test in Live Playground) to confirm your token returns all authorized VidCine tools.',
          },
          {
            num: '04.',
            title: 'Send a storyboard-to-video task',
            detail:
              'Paste the starter prompt into your Grok agent session to author scenes and render video clips live in VidCine.',
          },
        ],
      };
    }

    return {
      agentName: 'Universal MCP Client',
      jsonFilename: 'vidcine.mcp.json',
      savePath: 'Any MCP-compatible client (Cursor, Windsurf, Cline, Goose, custom agents)',
      jsonTemplate: universalJson,
      cliLabel: 'Discovery Manifest & cURL Check',
      cliCommand: `curl -s "${activeManifestEndpoint}"`,
      verifyPrompt:
        'List available tools from vidcine-flow-studio, call vidcine_create_storyboard with 4 beats, and call vidcine_render_storyboard with enableSubtitles: true.',
      steps: [
        {
          num: '01.',
          title: 'Mint a local scoped token',
          detail:
            'Generate a local bearer token below with the exact permissions your agent needs (`storyboard:read`, `storyboard:write`, `video:render`).',
        },
        {
          num: '02.',
          title: 'Save vidcine.mcp.json',
          detail:
            'Copy or download the universal pre-configured JSON file into your MCP client configuration directory.',
        },
        {
          num: '03.',
          title: 'Confirm endpoint reachability',
          detail:
            'Use the Live Studio URL for remote agents or switch to Local Self-Hosted (`http://localhost:3000/api/mcp`) when running locally.',
        },
        {
          num: '04.',
          title: 'Start directing via MCP',
          detail:
            'Keep VidCine Flow Studio open in your browser so incoming `vidcine_render_storyboard` jobs render immediately on the video canvas.',
        },
      ],
    };
  }, [setupAgent, activeSetupEndpoint, activeManifestEndpoint, tokenPlaceholder]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[150] bg-[#09090b] text-zinc-100 flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Agent Connectors & Open-Source Hub"
    >
      {/* Top Bar */}
      <header className="h-14 shrink-0 border-b border-zinc-800 bg-[#0d0d11] px-5 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 min-w-0 text-sm">
          <span className="font-semibold text-white whitespace-nowrap shrink-0">VidCine Flow Studio</span>
          <span aria-hidden="true" className="text-zinc-600">/</span>
          <span className="text-zinc-300 font-medium truncate">Agent Connectors & Open-Source Hub</span>
          <span aria-hidden="true" className="hidden sm:inline text-zinc-700">·</span>
          <span className="hidden sm:inline text-xs font-mono text-emerald-400 whitespace-nowrap shrink-0">
            MIT Open Source · Zero API Keys
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={refreshHubData}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <span className={`material-symbols-outlined text-[15px] ${loading ? 'animate-spin' : ''}`}>refresh</span>
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Back to Studio</span>
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-[248px] shrink-0 border-r border-zinc-800 bg-[#0b0b0f] p-4 flex flex-col justify-between gap-6 overflow-y-auto dark-scrollbar">
          <nav className="flex flex-col gap-1" aria-label="Hub sections">
            {SECTIONS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full px-3 py-2.5 rounded-lg text-left text-xs font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/80'
                  }`}
                >
                  <span className="material-symbols-outlined text-[17px]">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Local Connection Summary */}
          <div className="pt-4 border-t border-zinc-800/80 flex flex-col gap-3 text-xs">
            <div className="flex flex-col gap-1">
              <span className="text-zinc-500">Local Engine</span>
              <span className="font-mono text-zinc-200">
                {runtime?.mode === 'ollama-local' ? `Ollama (${runtime.ollamaModel})` : 'Offline Local Director'}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-zinc-500">Live Studio Bridge</span>
              <div className="flex items-center gap-2">
                {liveConnected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                )}
                <span className={liveConnected ? 'text-emerald-400 font-medium' : 'text-zinc-400'}>
                  {liveConnected ? 'Live SSE Connected' : 'Connecting...'}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-zinc-500">MCP Endpoint</span>
              <span className="font-mono text-[11px] text-zinc-300 truncate" title={mcpEndpoint}>
                {mcpEndpoint}
              </span>
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 overflow-y-auto dark-scrollbar p-6 lg:p-8">
          <div className="max-w-5xl mx-auto flex flex-col gap-8">
            {errorBanner && (
              <div className="p-3.5 rounded-lg border border-red-900/60 bg-red-950/30 text-xs text-red-200 flex items-center justify-between gap-4">
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="text-red-300 hover:text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* 1. OVERVIEW & AGENTS */}
            {section === 'overview' && (
              <>
                <div className="flex flex-col gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    Zero-Key Agent Connectors & Open-Source Hub
                  </h1>
                  <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
                    VidCine Flow Studio requires zero cloud API keys. Generate storyboards completely offline with the
                    built-in engine, connect an optional local Ollama model, or let Claude Code, Antigravity, OpenAI
                    Codex, and Grok drive your studio directly over Streamable HTTP MCP.
                  </p>
                </div>

                {/* Key Metrics Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 border border-zinc-800 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-zinc-800 bg-[#111115]">
                  <div className="p-4 flex flex-col gap-1">
                    <span className="text-xs text-zinc-500">Cloud API Keys Needed</span>
                    <span className="text-2xl font-mono font-semibold text-emerald-400 tabular-nums">0</span>
                    <span className="text-xs text-zinc-400">100% MIT Open Source</span>
                  </div>
                  <div className="p-4 flex flex-col gap-1">
                    <span className="text-xs text-zinc-500">Exposed MCP Tools</span>
                    <span className="text-2xl font-mono font-semibold text-white tabular-nums">
                      {manifest?.tools.length ?? 11}
                    </span>
                    <span className="text-xs text-zinc-400">Storyboard, subtitles & render</span>
                  </div>
                  <div className="p-4 flex flex-col gap-1">
                    <span className="text-xs text-zinc-500">Local Connector Tokens</span>
                    <span className="text-2xl font-mono font-semibold text-white tabular-nums">
                      {activeTokens.length}
                    </span>
                    <span className="text-xs text-zinc-400">SHA-256 hashed on server</span>
                  </div>
                  <div className="p-4 flex flex-col gap-1">
                    <span className="text-xs text-zinc-500">Recent MCP Render Jobs</span>
                    <span className="text-2xl font-mono font-semibold text-white tabular-nums">{jobs.length}</span>
                    <span className="text-xs text-zinc-400">Live browser canvas sync</span>
                  </div>
                </div>

                {/* Engines & Supported Agents Table */}
                <section className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-semibold text-white">Local Engines & Connected Agents</h2>
                      <p className="text-xs text-zinc-400">
                        Zero third-party API keys. External agents connect inward via MCP using their own CLI or workspace session.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('setup')}
                      className="px-3.5 py-2 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Get MCP Configs
                    </button>
                  </div>

                  <div className="border border-zinc-800 rounded-lg overflow-hidden bg-[#111115]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-800 text-zinc-400 bg-zinc-900/50">
                          <th className="py-2.5 px-4 font-medium">Director / Agent</th>
                          <th className="py-2.5 px-4 font-medium">Connection Mode</th>
                          <th className="py-2.5 px-4 font-medium">Status</th>
                          <th className="py-2.5 px-4 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/70">
                        {providers.map((p) => (
                          <tr key={p.id} className="hover:bg-zinc-900/40 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-white">{p.name}</div>
                              <div className="text-zinc-500 mt-0.5">{p.vendor} · {p.defaultModel}</div>
                            </td>
                            <td className="py-3 px-4 text-zinc-300">
                              {p.mode === 'local-engine'
                                ? 'Offline Local Engine'
                                : p.mode === 'ollama-local'
                                  ? 'Optional Local Ollama (127.0.0.1)'
                                  : 'Inbound MCP + Handoff Prompt'}
                            </td>
                            <td className="py-3 px-4">
                              {p.ready ? (
                                <span className="text-emerald-400 font-medium">Ready · Zero API Keys</span>
                              ) : (
                                <span className="text-amber-400 font-medium">Optional · Offline Fallback Active</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  if (p.mode === 'mcp-handoff') {
                                    setSetupAgent(
                                      p.id === 'claude'
                                        ? 'claude-code'
                                        : p.id === 'antigravity'
                                          ? 'antigravity'
                                          : p.id === 'codex'
                                            ? 'codex'
                                            : 'grok',
                                    );
                                    setSection('setup');
                                  } else {
                                    setDirectorTarget(p.id);
                                    setSection('opensource');
                                  }
                                }}
                                className="text-xs font-medium text-zinc-200 hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap"
                              >
                                {p.mode === 'mcp-handoff' ? 'Configure MCP' : 'Configure Runtime'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Active Render Jobs */}
                <section className="flex flex-col gap-3">
                  <h2 className="text-base font-semibold text-white">Recent Agent Render Jobs</h2>
                  {jobs.length === 0 ? (
                    <div className="border border-zinc-800 rounded-lg p-6 bg-[#111115] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-zinc-200">No external render jobs queued yet</p>
                        <p className="text-xs text-zinc-400 mt-1">
                          Mint a local connector token and call vidcine_render_storyboard from Claude Code, Antigravity,
                          Codex, Grok, or the Live Playground.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('tokens')}
                        className="px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Create First Local Token
                      </button>
                    </div>
                  ) : (
                    <div className="border border-zinc-800 rounded-lg overflow-hidden bg-[#111115]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-zinc-800 text-zinc-400 bg-zinc-900/50">
                            <th className="py-2.5 px-4 font-medium">Job ID</th>
                            <th className="py-2.5 px-4 font-medium">Agent / Token</th>
                            <th className="py-2.5 px-4 font-medium">Progress</th>
                            <th className="py-2.5 px-4 font-medium">Status</th>
                            <th className="py-2.5 px-4 font-medium text-right">Updated</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800/70">
                          {jobs.slice(0, 8).map((job) => (
                            <tr key={job.jobId} className="hover:bg-zinc-900/40">
                              <td className="py-2.5 px-4 font-mono text-zinc-200">{job.jobId}</td>
                              <td className="py-2.5 px-4 text-zinc-300">
                                {job.tokenName} · {job.requestedByAgent}
                              </td>
                              <td className="py-2.5 px-4 font-mono tabular-nums text-zinc-200">
                                {job.completedCount}/{job.totalCount} ({job.progress}%)
                              </td>
                              <td className="py-2.5 px-4">
                                <span
                                  className={
                                    job.status === 'completed'
                                      ? 'text-emerald-400 font-medium'
                                      : job.status === 'failed'
                                        ? 'text-red-400 font-medium'
                                        : 'text-amber-400 font-medium'
                                  }
                                >
                                  {job.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-zinc-400">
                                {formatTimestamp(job.updatedAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}

            {/* 2. MCP SETUP (Step-by-Step Guide & Pre-Configured JSON File Template) */}
            {section === 'setup' && (
              <>
                <div className="flex flex-col gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-white">MCP Setup</h1>
                  <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
                    Follow the step-by-step instructions and download a pre-configured JSON file template to connect
                    your local Claude Code, Antigravity, OpenAI Codex, or Grok agent directly to VidCine Flow Studio—with
                    zero cloud API keys.
                  </p>
                </div>

                {/* Agent Selector & Target Endpoint Bar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-zinc-900 border border-zinc-800 self-start">
                    {AGENT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSetupAgent(opt.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          setupAgent === opt.id
                            ? 'bg-zinc-100 text-zinc-950'
                            : 'text-zinc-400 hover:text-zinc-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 p-1 rounded-lg bg-zinc-900 border border-zinc-800 self-start">
                    <button
                      type="button"
                      onClick={() => setSetupEndpointMode('current')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        setupEndpointMode === 'current'
                          ? 'bg-zinc-100 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      Current Studio URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupEndpointMode('localhost')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        setupEndpointMode === 'localhost'
                          ? 'bg-zinc-100 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      Localhost (:3000)
                    </button>
                  </div>
                </div>

                {/* Step-by-Step Instructions */}
                <section className="border border-zinc-800 rounded-lg bg-[#111115] divide-y divide-zinc-800/80">
                  <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-semibold text-white">
                        Connect {setupConfig.agentName} in 4 Steps
                      </h2>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Target endpoint:{' '}
                        <span className="font-mono text-zinc-200">{activeSetupEndpoint}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleQuickMintForSetup}
                        disabled={quickMinting}
                        className="px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {quickMinting
                          ? 'Minting Token...'
                          : revealedSecret
                            ? 'Mint New Local Token'
                            : `Quick-Mint Token for ${setupConfig.agentName}`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSection('tokens')}
                        className="px-3 py-2 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Manage Tokens
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-zinc-800/80">
                    {setupConfig.steps.slice(0, 2).map((step) => (
                      <div key={step.num} className="p-5 flex flex-col gap-1.5">
                        <span className="font-mono text-xs font-semibold text-amber-400">{step.num}</span>
                        <h3 className="text-sm font-semibold text-white">{step.title}</h3>
                        <p className="text-xs text-zinc-400 leading-relaxed">{step.detail}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-zinc-800/80">
                    {setupConfig.steps.slice(2, 4).map((step) => (
                      <div key={step.num} className="p-5 flex flex-col gap-1.5">
                        <span className="font-mono text-xs font-semibold text-amber-400">{step.num}</span>
                        <h3 className="text-sm font-semibold text-white">{step.title}</h3>
                        <p className="text-xs text-zinc-400 leading-relaxed">{step.detail}</p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Pre-Configured JSON File Template */}
                <section className="border border-zinc-800 rounded-lg p-5 bg-[#111115] flex flex-col gap-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex flex-col gap-1">
                      <h2 className="text-base font-semibold text-white">
                        Pre-Configured JSON File Template
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span className="font-mono text-zinc-200">{setupConfig.jsonFilename}</span>
                        <span aria-hidden="true">·</span>
                        <span>Save to: {setupConfig.savePath}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {revealedSecret && (
                        <button
                          type="button"
                          onClick={() => setIncludeLiveTokenInJson((v) => !v)}
                          className="px-3 py-2 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer"
                        >
                          {includeLiveTokenInJson ? 'Use Placeholder Token' : 'Inject Minted Token'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => copyText('setup-json', setupConfig.jsonTemplate)}
                        className="px-3.5 py-2 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs font-medium text-white whitespace-nowrap cursor-pointer"
                      >
                        {copiedId === 'setup-json' ? 'Copied JSON' : 'Copy JSON'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(setupConfig.jsonFilename, setupConfig.jsonTemplate, 'application/json')
                        }
                        className="px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]">download</span>
                        <span>Download {setupConfig.jsonFilename}</span>
                      </button>
                    </div>
                  </div>

                  {revealedSecret && includeLiveTokenInJson && (
                    <div className="text-xs text-emerald-400">
                      Your newly minted local token (<span className="font-mono">{revealedSecret.token.prefix}</span>) is
                      pre-filled in this JSON template (memory only — never saved to browser storage).
                    </div>
                  )}

                  <pre className="p-4 rounded-lg bg-[#09090b] border border-zinc-800 text-xs font-mono text-zinc-100 overflow-x-auto whitespace-pre">
                    {setupConfig.jsonTemplate}
                  </pre>

                  {/* Agent-Specific CLI / Config Companion Block */}
                  <div className="flex flex-col gap-2 pt-2 border-t border-zinc-800/80">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs font-medium text-zinc-300">{setupConfig.cliLabel}</span>
                      <button
                        type="button"
                        onClick={() => copyText('setup-cli', setupConfig.cliCommand)}
                        className="text-xs font-medium text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
                      >
                        {copiedId === 'setup-cli' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="p-3.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs font-mono text-zinc-200 overflow-x-auto whitespace-pre-wrap break-all">
                      {setupConfig.cliCommand}
                    </pre>
                  </div>

                  {/* Starter Verification Prompt */}
                  <div className="flex flex-col gap-2 pt-2 border-t border-zinc-800/80">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs font-medium text-zinc-300">
                        Step 04 Starter Prompt for {setupConfig.agentName}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => copyText('setup-verify', setupConfig.verifyPrompt)}
                          className="text-xs font-medium text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
                        >
                          {copiedId === 'setup-verify' ? 'Copied Prompt' : 'Copy Prompt'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSection('playground')}
                          className="text-xs font-medium text-amber-400 hover:text-amber-300 cursor-pointer whitespace-nowrap"
                        >
                          Test in Live Playground →
                        </button>
                      </div>
                    </div>
                    <pre className="p-3.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs font-mono text-zinc-200 overflow-x-auto whitespace-pre-wrap">
                      {setupConfig.verifyPrompt}
                    </pre>
                  </div>
                </section>

                {/* MCP Tools Catalog */}
                <section className="flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-white">Exposed Storyboard & Render Tools</h2>
                      <p className="text-xs text-zinc-400">
                        Available automatically when any MCP client connects to {activeSetupEndpoint}.
                      </p>
                    </div>
                    <input
                      type="search"
                      value={toolSearch}
                      onChange={(e) => setToolSearch(e.target.value)}
                      placeholder="Filter tools or scopes..."
                      className="w-full sm:w-64 px-3 py-1.5 rounded-lg bg-[#111115] border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                  </div>

                  <div className="border border-zinc-800 rounded-lg overflow-hidden bg-[#111115]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-800 text-zinc-400 bg-zinc-900/50">
                          <th className="py-2.5 px-4 font-medium">Tool Name</th>
                          <th className="py-2.5 px-4 font-medium">Required Scope</th>
                          <th className="py-2.5 px-4 font-medium">Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/70">
                        {filteredTools.map((tool) => (
                          <tr key={tool.name} className="hover:bg-zinc-900/40">
                            <td className="py-2.5 px-4 font-mono font-medium text-white whitespace-nowrap">
                              {tool.name}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-zinc-400 whitespace-nowrap">
                              {tool.requiredScope}
                            </td>
                            <td className="py-2.5 px-4 text-zinc-300 leading-relaxed">{tool.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}

            {/* 3. LOCAL ACCESS TOKENS */}
            {section === 'tokens' && (
              <>
                <div className="flex flex-col gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-white">Local MCP Access Tokens</h1>
                  <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
                    These are local bearer tokens minted by your own VidCine server so external agents (Claude Code,
                    Antigravity, Codex, Grok) can safely call <code className="font-mono text-zinc-200">/api/mcp</code>.
                    No cloud API keys are involved.
                  </p>
                </div>

                {revealedSecret && (
                  <div className="border border-emerald-700/60 bg-emerald-950/25 rounded-lg p-5 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold text-emerald-300">
                          Local token minted: {revealedSecret.token.name}
                        </h3>
                        <p className="text-xs text-zinc-300 mt-0.5">
                          Copy this token now. It is shown only once and stored hashed on your local server.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRevealedSecret(null)}
                        className="text-xs text-zinc-400 hover:text-white cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-xs text-emerald-200 break-all">
                        {revealedSecret.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText('new-secret', revealedSecret.secret)}
                        className="px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {copiedId === 'new-secret' ? 'Copied' : 'Copy Token'}
                      </button>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleCreateToken}
                  className="border border-zinc-800 rounded-lg p-5 bg-[#111115] flex flex-col gap-5"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5 text-xs">
                      <span className="font-medium text-zinc-300">Token Name</span>
                      <input
                        type="text"
                        value={newTokenName}
                        onChange={(e) => setNewTokenName(e.target.value)}
                        placeholder="e.g., Claude Code Local Workstation"
                        maxLength={64}
                        className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-xs">
                      <span className="font-medium text-zinc-300">Target Agent</span>
                      <select
                        value={newTokenAgent}
                        onChange={(e) => setNewTokenAgent(e.target.value as AgentType)}
                        className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 text-sm text-white focus:outline-none focus:border-zinc-500"
                      >
                        {AGENT_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-medium text-zinc-300">Permission Scopes</span>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {SCOPE_OPTIONS.map((s) => {
                        const checked = newTokenScopes.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`p-3 rounded-lg border text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'border-zinc-500 bg-zinc-900/90 text-white'
                                : 'border-zinc-800 bg-[#09090b] text-zinc-400 hover:border-zinc-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 font-medium">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleScope(s.id)}
                                className="accent-white"
                              />
                              <span>{s.label}</span>
                            </div>
                            <div className="font-mono text-[11px] text-zinc-400 mt-1">{s.id}</div>
                            <p className="text-zinc-500 mt-1 leading-snug">{s.desc}</p>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={creatingToken}
                      className="px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {creatingToken ? 'Generating...' : 'Generate Scoped Local Token'}
                    </button>
                  </div>
                </form>

                {/* Tokens Table */}
                <section className="flex flex-col gap-3">
                  <h2 className="text-base font-semibold text-white">Issued Local Tokens</h2>
                  {tokens.length === 0 ? (
                    <div className="border border-zinc-800 rounded-lg p-6 bg-[#111115] text-xs text-zinc-400">
                      No local connector tokens minted yet. Create one above to connect Claude Code, Antigravity, Codex,
                      or Grok to <code className="font-mono text-zinc-200">{mcpEndpoint}</code>.
                    </div>
                  ) : (
                    <div className="border border-zinc-800 rounded-lg overflow-hidden bg-[#111115]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-zinc-800 text-zinc-400 bg-zinc-900/50">
                            <th className="py-2.5 px-4 font-medium">Name</th>
                            <th className="py-2.5 px-4 font-medium">Prefix</th>
                            <th className="py-2.5 px-4 font-medium">Scopes</th>
                            <th className="py-2.5 px-4 font-medium">Last Used</th>
                            <th className="py-2.5 px-4 font-medium text-right">Status / Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800/70">
                          {tokens.map((t) => (
                            <tr key={t.id} className="hover:bg-zinc-900/40">
                              <td className="py-3 px-4">
                                <div className="font-semibold text-white">{t.name}</div>
                                <div className="text-zinc-500 mt-0.5">{t.agentType}</div>
                              </td>
                              <td className="py-3 px-4 font-mono text-zinc-300">{t.prefix}</td>
                              <td className="py-3 px-4 font-mono text-[11px] text-zinc-400">
                                {t.scopes.join(' · ')}
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums text-zinc-400">
                                {formatTimestamp(t.lastUsedAt)}
                              </td>
                              <td className="py-3 px-4 text-right">
                                {t.revokedAt ? (
                                  <span className="text-zinc-500">Revoked</span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeToken(t.id)}
                                    className="text-red-400 hover:text-red-300 font-medium cursor-pointer whitespace-nowrap"
                                  >
                                    Revoke
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}

            {/* 4. OPEN SOURCE & LOCAL RUNTIME */}
            {section === 'opensource' && (
              <>
                <div className="flex flex-col gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    Open Source (MIT) & Local Runtime
                  </h1>
                  <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
                    Run VidCine Flow Studio completely free of cloud API keys. Choose between the built-in Offline Local
                    Director and an optional local Ollama open-source LLM server, or generate one-click MCP handoff
                    prompts for external agents.
                  </p>
                </div>

                {/* Local Runtime Settings (Offline Engine + Optional Loopback Ollama) */}
                <form
                  onSubmit={handleSaveRuntime}
                  className="border border-zinc-800 rounded-lg p-5 bg-[#111115] flex flex-col gap-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-white">Local Storyboard Runtime</h2>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Loopback-only local Ollama connection (<code className="font-mono text-zinc-300">localhost</code> /{' '}
                        <code className="font-mono text-zinc-300">127.0.0.1</code>) with automatic offline fallback.
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${
                        runtime?.ollamaReachable ? 'text-emerald-400' : 'text-zinc-400'
                      }`}
                    >
                      {runtime?.ollamaReachable
                        ? `Ollama Detected (${runtime.availableModels.length} models)`
                        : 'Offline Engine Active'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-medium text-zinc-300">Preferred Local Engine</span>
                      <select
                        value={enginePreference}
                        onChange={(e) => setEnginePreference(e.target.value as 'offline-engine' | 'ollama-local')}
                        className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 text-sm text-white focus:outline-none focus:border-zinc-500"
                      >
                        <option value="offline-engine">Offline Local Director (Default)</option>
                        <option value="ollama-local">Local Ollama Server (Auto-Fallback)</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="font-medium text-zinc-300">Local Ollama URL (Loopback Only)</span>
                      <input
                        type="text"
                        value={ollamaUrlInput}
                        onChange={(e) => setOllamaUrlInput(e.target.value)}
                        placeholder="http://127.0.0.1:11434"
                        className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-xs text-white focus:outline-none focus:border-zinc-500"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="font-medium text-zinc-300">Local Ollama Model</span>
                      <input
                        type="text"
                        value={ollamaModelInput}
                        onChange={(e) => setOllamaModelInput(e.target.value)}
                        placeholder="llama3.2"
                        list="ollama-detected-models"
                        className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-xs text-white focus:outline-none focus:border-zinc-500"
                      />
                      <datalist id="ollama-detected-models">
                        {(runtime?.availableModels || []).map((m) => (
                          <option key={m} value={m} />
                        ))}
                      </datalist>
                    </label>
                  </div>

                  {runtimeFeedback && <p className="text-xs text-emerald-300">{runtimeFeedback}</p>}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingRuntime}
                      className="px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {savingRuntime ? 'Checking Local Runtime...' : 'Test & Save Local Runtime'}
                    </button>
                  </div>
                </form>

                {/* Zero-Key Storyboard Generator / Agent MCP Handoff */}
                <form
                  onSubmit={handleRunDirector}
                  className="border border-zinc-800 rounded-lg p-5 bg-[#111115] flex flex-col gap-5"
                >
                  <div>
                    <h2 className="text-base font-semibold text-white">Local Director & Agent Handoff Builder</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Run instantly with the Offline Local Director or Local Ollama, or generate a ready-to-paste MCP
                      task prompt for Claude Code, Antigravity, Codex, or Grok.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-medium text-zinc-300">Director Target</span>
                      <select
                        value={directorTarget}
                        onChange={(e) => setDirectorTarget(e.target.value as DirectorTarget)}
                        className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 text-sm text-white focus:outline-none focus:border-zinc-500"
                      >
                        <option value="offline-engine">Offline Local Director (Zero Keys)</option>
                        <option value="ollama-local">Local Ollama Model (Zero Keys)</option>
                        <option value="claude">Claude Code (MCP Handoff)</option>
                        <option value="antigravity">Antigravity Agent (MCP Handoff)</option>
                        <option value="codex">OpenAI Codex (MCP Handoff)</option>
                        <option value="grok">Grok (MCP Handoff)</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="font-medium text-zinc-300">Visual Style</span>
                      <select
                        value={directorStyle}
                        onChange={(e) => setDirectorStyle(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 text-sm text-white focus:outline-none focus:border-zinc-500"
                      >
                        {STYLE_PRESETS.map((st) => (
                          <option key={st.label} value={st.label}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="font-medium text-zinc-300">Aspect</span>
                        <select
                          value={directorAspectRatio}
                          onChange={(e) => setDirectorAspectRatio(e.target.value as AspectRatioType)}
                          className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 text-sm text-white focus:outline-none focus:border-zinc-500"
                        >
                          <option value="16:9">16:9</option>
                          <option value="9:16">9:16</option>
                          <option value="1:1">1:1</option>
                          <option value="4:5">4:5</option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className="font-medium text-zinc-300">Beats</span>
                        <input
                          type="number"
                          min={3}
                          max={12}
                          value={directorBeats}
                          onChange={(e) => setDirectorBeats(Math.max(3, Math.min(12, Number(e.target.value) || 4)))}
                          className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-sm text-white focus:outline-none focus:border-zinc-500"
                        />
                      </label>
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5 text-xs">
                    <span className="font-medium text-zinc-300">Video Concept / Script Brief</span>
                    <textarea
                      rows={3}
                      value={directorConcept}
                      onChange={(e) => setDirectorConcept(e.target.value)}
                      placeholder="Describe the story, pacing, or product demo you want to turn into storyboard beats..."
                      className="px-3 py-2.5 rounded-lg bg-[#09090b] border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 resize-y"
                    />
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={runningDirector}
                      className="px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {runningDirector
                        ? 'Running...'
                        : directorTarget === 'offline-engine' || directorTarget === 'ollama-local'
                          ? 'Generate Local Storyboard'
                          : 'Generate MCP Handoff Prompt'}
                    </button>
                  </div>
                </form>

                {(directorSummary || directorHandoff || directorScenes.length > 0) && (
                  <div className="border border-zinc-800 rounded-lg p-5 bg-[#111115] flex flex-col gap-4">
                    {directorSummary && <p className="text-sm font-medium text-white">{directorSummary}</p>}
                    {directorSteps.length > 0 && (
                      <div className="flex flex-col gap-1.5 text-xs text-zinc-400">
                        {directorSteps.map((st) => (
                          <div key={st.id} className="flex items-start gap-2">
                            <span className="font-mono text-zinc-300">{st.label}:</span>
                            <span>{st.detail}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {directorHandoff && (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-zinc-200">One-Click MCP Task Prompt</span>
                          <button
                            type="button"
                            onClick={() => copyText('handoff-prompt', directorHandoff)}
                            className="text-zinc-200 hover:text-white font-medium cursor-pointer"
                          >
                            {copiedId === 'handoff-prompt' ? 'Copied' : 'Copy Prompt'}
                          </button>
                        </div>
                        <pre className="p-3.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs font-mono text-zinc-200 whitespace-pre-wrap">
                          {directorHandoff}
                        </pre>
                      </div>
                    )}
                    {directorScenes.length > 0 && (
                      <div className="flex items-center justify-between gap-4 pt-2 border-t border-zinc-800">
                        <span className="text-xs text-zinc-300">
                          Generated {directorScenes.length} beats with synchronized voiceover subtitles.
                        </span>
                        <button
                          type="button"
                          onClick={handleApplyDirectorScenes}
                          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Load Into VidCine Timeline
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Self-Hosting & MIT License Guide */}
                <section className="border border-zinc-800 rounded-lg p-5 bg-[#111115] flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-white">Self-Hosting & MIT Open-Source License</h2>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Clone, modify, self-host, or fork freely under the MIT License—no API keys or vendor lock-in.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'self-host-cmd',
                          'npm install && npm run dev\n# Optional local LLM:\nollama pull llama3.2 && ollama serve',
                        )
                      }
                      className="text-xs font-medium text-zinc-200 hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      {copiedId === 'self-host-cmd' ? 'Copied Commands' : 'Copy Setup Commands'}
                    </button>
                  </div>
                  <pre className="p-3.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs font-mono text-zinc-200 overflow-x-auto">
{`# 1. Run locally with zero API keys
npm install
npm run dev

# 2. Optional: Enable local open-weight models with Ollama
ollama pull llama3.2
ollama serve

# 3. Repository open-source files included
# LICENSE (MIT) · README.md · CONTRIBUTING.md · mcp-configs/`}
                  </pre>
                </section>
              </>
            )}

            {/* 5. LIVE PLAYGROUND & LOG */}
            {section === 'playground' && (
              <>
                <div className="flex flex-col gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-white">Live MCP Playground & Activity Log</h1>
                  <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
                    Test real JSON-RPC 2.0 calls against <code className="font-mono text-zinc-200">/api/mcp</code> using
                    a locally minted bearer token and monitor incoming agent calls.
                  </p>
                </div>

                <div className="border border-zinc-800 rounded-lg p-5 bg-[#111115] flex flex-col gap-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-medium text-zinc-300">Local Bearer Token (Memory Only)</span>
                      <input
                        type="password"
                        value={playgroundToken}
                        onChange={(e) => setPlaygroundToken(e.target.value)}
                        placeholder="Paste vc_live_... token from Local Access Tokens"
                        className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="font-medium text-zinc-300">MCP Tool / Method</span>
                      <select
                        value={selectedPresetId}
                        onChange={(e) => handleSelectPreset(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-xs text-white focus:outline-none focus:border-zinc-500"
                      >
                        {PLAYGROUND_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="flex flex-col gap-1.5 text-xs">
                    <span className="font-medium text-zinc-300">Arguments (JSON)</span>
                    <textarea
                      rows={5}
                      value={playgroundArgsJson}
                      onChange={(e) => setPlaygroundArgsJson(e.target.value)}
                      className="px-3 py-2.5 rounded-lg bg-[#09090b] border border-zinc-800 font-mono text-xs text-zinc-200 focus:outline-none focus:border-zinc-500"
                    />
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={playgroundRunning}
                      onClick={handleRunPlayground}
                      className="px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {playgroundRunning ? 'Calling /api/mcp...' : 'Run MCP Call'}
                    </button>
                  </div>

                  {playgroundResponse && (
                    <div className="flex flex-col gap-1.5 pt-2 border-t border-zinc-800">
                      <div className="text-xs font-mono text-zinc-400">
                        HTTP {playgroundResponse.status}
                      </div>
                      <pre className="p-3.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs font-mono text-zinc-200 max-h-72 overflow-auto whitespace-pre-wrap">
                        {playgroundResponse.body}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Activity Table */}
                <section className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-white">Incoming MCP Activity</h2>
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-900 border border-zinc-800">
                      {(['all', 'ok', 'error', 'denied'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setActivityFilter(f)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                            activityFilter === f ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredActivity.length === 0 ? (
                    <div className="border border-zinc-800 rounded-lg p-6 bg-[#111115] text-xs text-zinc-400">
                      No MCP activity recorded for this filter yet.
                    </div>
                  ) : (
                    <div className="border border-zinc-800 rounded-lg overflow-hidden bg-[#111115]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-zinc-800 text-zinc-400 bg-zinc-900/50">
                            <th className="py-2.5 px-4 font-medium">Time</th>
                            <th className="py-2.5 px-4 font-medium">Token / Agent</th>
                            <th className="py-2.5 px-4 font-medium">Method / Tool</th>
                            <th className="py-2.5 px-4 font-medium">Status</th>
                            <th className="py-2.5 px-4 font-medium text-right">Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800/70">
                          {filteredActivity.slice(0, 25).map((entry) => (
                            <tr key={entry.id} className="hover:bg-zinc-900/40">
                              <td className="py-2.5 px-4 font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                                {formatTimestamp(entry.timestamp)}
                              </td>
                              <td className="py-2.5 px-4 text-zinc-200">
                                {entry.tokenName} · {entry.agentType}
                              </td>
                              <td className="py-2.5 px-4 font-mono text-zinc-200">
                                {entry.toolName || entry.method}
                              </td>
                              <td className="py-2.5 px-4">
                                <span
                                  className={
                                    entry.status === 'ok'
                                      ? 'text-emerald-400 font-medium'
                                      : entry.status === 'denied'
                                        ? 'text-amber-400 font-medium'
                                        : 'text-red-400 font-medium'
                                  }
                                >
                                  {entry.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-zinc-400">
                                {entry.durationMs}ms
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
