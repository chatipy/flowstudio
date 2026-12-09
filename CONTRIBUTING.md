# Contributing to VidCine Flow Studio

Thank you for contributing to **VidCine Flow Studio**! This project is open source under the **MIT License** and follows a strict **zero cloud API keys** philosophy.

## Development Principles

1. **Zero Cloud API Keys**: All core features must work out of the box locally without requiring third-party API keys or paid cloud secrets.
2. **Local-First & Private**: Optional local model integrations (such as Ollama) must stay restricted to loopback hosts (`localhost` / `127.0.0.1`) and gracefully fall back to the offline engine.
3. **Standards-Compliant MCP**: Any new storyboard or rendering action should be exposed cleanly via `/api/mcp` with explicit scope enforcement (`storyboard:read`, `storyboard:write`, `video:render`).

## Local Setup

```bash
npm install
npm run dev
```

Run typechecking and production build verification before opening a pull request:

```bash
npm run lint
npm run build
```

## Great Ways to Contribute

- **Visual Styles & Canvas Shaders**: Add new style presets and procedural rendering styles for the browser video canvas.
- **Subtitle Presets**: Contribute new viral typography layouts and timing engines for voiceover-to-subtitle synchronization.
- **MCP Agent Plugins**: Improve ready-to-use config templates in `mcp-configs/` for emerging MCP clients.
- **Local LLM Adapters**: Improve prompt parsing and structured JSON extraction for open-weight models running on Ollama.

## Pull Request Checklist

- [ ] No API keys, tokens, or proprietary secrets added
- [ ] `npm run lint` passes cleanly
- [ ] `npm run build` succeeds
- [ ] Updated `README.md` or `mcp-configs/` if new tools or options were introduced
