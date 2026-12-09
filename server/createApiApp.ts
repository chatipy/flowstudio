import express from 'express';
import type { Express, Router } from 'express';
import { createMcpHubRouter } from './mcpHub';
import { createAgentDispatcherRouter } from './agentDispatcher';
import {
  generateLocalArtDirection,
  generateLocalFlowText,
  getLocalRuntimeConfig,
  probeOllamaRuntime,
  updateLocalRuntimeConfig,
} from './localEngine';

export function createApiRouter(): Router {
  const api = express.Router();

  api.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'vidcine-flow-studio',
      license: 'MIT',
      zeroApiKeys: true,
    });
  });

  // Local Runtime & Optional Ollama inspection / configuration (loopback-only, zero API keys)
  api.get('/runtime/status', async (_req, res) => {
    const status = await probeOllamaRuntime();
    res.json(status);
  });

  api.put('/runtime/config', async (req, res) => {
    const { enginePreference, ollamaBaseUrl, ollamaModel } = req.body ?? {};
    const result = updateLocalRuntimeConfig({
      enginePreference,
      ollamaBaseUrl,
      ollamaModel,
    });
    if (result.error) {
      return res.status(400).json({ error: result.error, config: getLocalRuntimeConfig() });
    }
    const status = await probeOllamaRuntime();
    return res.json(status);
  });

  api.use('/', createMcpHubRouter());
  api.use('/', createAgentDispatcherRouter());

  // Zero-API-key text orchestration endpoint (Local Ollama if active & reachable, otherwise Offline Local Engine)
  api.post('/flow/text', async (req, res) => {
    try {
      const { prompt } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: 'Prompt must be a non-empty string.' });
      }
      const { text, engine } = await generateLocalFlowText(prompt.slice(0, 8000));
      return res.json({ text, engine, zeroApiKeys: true });
    } catch (err: any) {
      console.error('[VidCine Local Engine /api/flow/text]', err?.message || err);
      return res.status(500).json({
        error: err?.message || 'Local storyboard engine encountered an error.',
      });
    }
  });

  // Zero-API-key semantic art direction endpoint for browser canvas rendering
  api.post('/flow/art-direct', async (req, res) => {
    try {
      const { prompt, aspectRatio, styleHint } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: 'Prompt is required.' });
      }
      const direction = generateLocalArtDirection(
        prompt.slice(0, 1200),
        typeof aspectRatio === 'string' ? aspectRatio.slice(0, 16) : '16:9',
        typeof styleHint === 'string' ? styleHint.slice(0, 80) : undefined,
      );
      return res.json(direction);
    } catch (err: any) {
      console.error('[VidCine Local Engine /api/flow/art-direct]', err?.message || err);
      return res.status(500).json({
        error: err?.message || 'Local art direction failed.',
      });
    }
  });

  return api;
}

/**
 * Creates a standalone Express app mounting the API router across local, subpath (/flowstudio/api),
 * and Netlify Functions (/.netlify/functions/api) base paths.
 */
export function createApiApp(): Express {
  const app = express();
  app.use(express.json({ limit: '50mb' }));
  const apiRouter = createApiRouter();
  app.use('/api', apiRouter);
  app.use('/flowstudio/api', apiRouter);
  app.use('/.netlify/functions/api', apiRouter);
  app.use('/', apiRouter);
  return app;
}
