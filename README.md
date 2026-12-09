# VidCine Flow Studio

An **open-source (MIT), zero-API-key** video storyboard, subtitle, and MCP-connected production studio.

VidCine Flow Studio works **100% offline out of the box** using a built-in local storyboard and canvas rendering engine, supports **optional local open-source LLMs via Ollama** (no API keys), and exposes a standards-compliant **Streamable HTTP MCP server** so external coding and creative agents (**Claude Code**, **Antigravity**, **OpenAI Codex**, **Grok**, and any MCP client) can generate storyboards, refine beats, sync voiceover subtitles, and trigger live video rendering directly inside the studio.

## Key Capabilities

- **Zero Cloud API Keys**: No `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, or `XAI_API_KEY` required or stored.
- **Offline Local Storyboard Engine**: Built-in multi-beat storyboard planner, style-aware art direction, and HTML5 Canvas video synthesis running completely locally.
- **Optional Local Ollama Support**: Point VidCine at a local Ollama instance (`http://127.0.0.1:11434`, loopback-only) to generate scripts with open-weight models (`llama3.2`, `qwen2.5`, `mistral`, etc.).
- **Automatic Voiceover Subtitles**: Converts beat voiceovers into timed on-video caption overlays and downloadable `.SRT` files using live typography presets.
- **Streamable HTTP MCP Server (`/api/mcp`)**: Full JSON-RPC 2.0 MCP server with 11 storyboard/subtitle/render tools and locally minted, SHA-256 hashed scoped bearer tokens (`storyboard:read`, `storyboard:write`, `video:render`).

## Quick Start (Self-Hosting)

```bash
git clone <your-repo-url> vidcine-flow-studio
cd vidcine-flow-studio
npm install
npm run dev
```

Open `http://localhost:3000` in your browser—no API keys or `.env` secrets required.

### Optional: Enable Local Ollama Models

1. Install and start [Ollama](https://ollama.com/) locally:
   ```bash
   ollama pull llama3.2
   ollama serve
   ```
2. Open **Agent Connectors → Open Source & Local Runtime** in VidCine Flow Studio (or set `OLLAMA_BASE_URL=http://127.0.0.1:11434` and `OLLAMA_MODEL=llama3.2` in `.env`).
3. Switch the director engine to **Local Ollama Model**. If Ollama is stopped, VidCine falls back seamlessly to the Offline Local Engine.

## Connecting External Agents (MCP)

VidCine does not ask for your Anthropic, OpenAI, Google, or xAI API keys. Instead, connect your existing agent directly to VidCine's local MCP server:

1. Open **Agent Connectors** inside VidCine Flow Studio.
2. Mint a local scoped bearer token under **Access Tokens** (`storyboard:read`, `storyboard:write`, `video:render`).
3. Use one of the ready-to-use templates in `mcp-configs/` (or copy directly from **MCP Setup & Configs** in the app):
   - **Claude Code**: `mcp-configs/claude-code.mcp.json` or:
     ```bash
     claude mcp add --transport http vidcine http://localhost:3000/api/mcp \
       --header "Authorization: Bearer YOUR_LOCAL_TOKEN"
     ```
   - **Antigravity**: `mcp-configs/antigravity.mcp.json`
   - **OpenAI Codex**: `mcp-configs/codex.config.toml`
   - **Grok / Generic MCP Client**: `mcp-configs/grok-generic.mcp.json`

### Exposed MCP Tools

| Tool | Required Scope | Description |
| :--- | :--- | :--- |
| `vidcine_list_storyboards` | `storyboard:read` | List storyboards in the workspace |
| `vidcine_get_storyboard` | `storyboard:read` | Inspect beats, prompts, voiceovers, and subtitle settings |
| `vidcine_create_storyboard` | `storyboard:write` | Create a new storyboard from a brief or explicit beat array |
| `vidcine_add_beat` | `storyboard:write` | Append a beat with auto-synced voiceover subtitle |
| `vidcine_update_beat` | `storyboard:write` | Edit a beat and resync captions |
| `vidcine_delete_beat` | `storyboard:write` | Remove a beat from the storyboard |
| `vidcine_update_subtitle_settings` | `storyboard:write` | Update font, color, alignment, and viral subtitle preset |
| `vidcine_render_beat_video` | `video:render` | Render a single beat to video with overlaid subtitles |
| `vidcine_render_storyboard` | `video:render` | Render the full storyboard live in VidCine |
| `vidcine_get_render_status` | `storyboard:read` | Poll progress of a render job |
| `vidcine_export_srt` | `storyboard:read` | Export timed `.SRT` captions |

## Production Build & Netlify Deployment (`vidcine.com/flowstudio`)

Run a standard Node.js production server:

```bash
npm run build
NODE_ENV=production npm start
```

Or deploy directly from **GitHub** to **Netlify** at **`https://vidcine.com/flowstudio`** using the included `netlify.toml` and `netlify/functions/api.ts` wrapper—see [DEPLOY_NETLIFY.md](./DEPLOY_NETLIFY.md) for the exact step-by-step guide.

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines on local development, visual styles, MCP tools, and local model adapters.

## License

Released under the [MIT License](./LICENSE).
