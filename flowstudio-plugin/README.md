# Flow Studio for Antigravity

Connect **Flow Studio** ([vidcine.com/flowstudio](https://vidcine.com/flowstudio)) directly inside **Google Antigravity** to orchestrate multi-shot films, storyboards, camera and lighting blueprints, synced voiceover subtitles, and live browser canvas video renders—with zero cloud API keys required.

## What's Included

- **MCP Server (`flowstudio`)** — Connects over Streamable HTTP to `https://vidcine.com/flowstudio/api/mcp` with 11 storyboard, subtitle, and video-rendering tools.
- **Agent Skill (`skills/flow-studio-director/SKILL.md`)** — Teaches Antigravity how to break a premise or script into cinematic beats, preserve character continuity, and trigger live renders.
- **Custom Subagent (`agents/film-director.md`)** — Dedicated cinema director persona for shot lists, lens selection, lighting setups, and voiceover pacing.
- **Workspace Rules (`rules/flowstudio-continuity.md`)** — Keeps recurring character traits, visual style presets, and subtitle pacing consistent across every scene edit.

## Quick Setup (Zero Coding)

1. Open **[Flow Studio](https://vidcine.com/flowstudio)** in your browser.
2. Open **Agent Connectors Hub → Antigravity Plugin** and click **1-Click Generate & Verify Plugin** to mint your scoped bearer token (`FLOW_STUDIO_TOKEN`).
3. Set `FLOW_STUDIO_TOKEN` in your environment (or paste it into the Flow Studio MCP connector settings in Antigravity).
4. Start directing in Antigravity chat:
   > *"Use Flow Studio to create a 4-shot 16:9 Cyberpunk Neon teaser with voiceover narration, enable bold_impact subtitles, and render all beats."*

## Available MCP Tools

| Tool | Scope | Purpose |
| --- | --- | --- |
| `vidcine_list_storyboards` | `storyboard:read` | List storyboards in your Flow Studio workspace |
| `vidcine_get_storyboard` | `storyboard:read` | Inspect the active project, beats, styles, and subtitles |
| `vidcine_create_storyboard` | `storyboard:write` | Generate a complete multi-beat storyboard from a premise or custom shot list |
| `vidcine_add_beat` | `storyboard:write` | Append a new cinematic scene beat (prompt, camera, lighting, voiceover, on-screen text) |
| `vidcine_update_beat` | `storyboard:write` | Refine an existing shot's framing, lighting, narration, or duration |
| `vidcine_delete_beat` | `storyboard:write` | Remove a scene beat from the timeline |
| `vidcine_reorder_beats` | `storyboard:write` | Reorder shots for tighter pacing |
| `vidcine_update_subtitles` | `storyboard:write` | Configure caption presets (`bold_impact`, `mrbeast`, `minimalist`, `neon_vibe`), fonts, and alignment |
| `vidcine_render_beat_video` | `video:render` | Render a single shot live on the Flow Studio timeline |
| `vidcine_render_storyboard` | `video:render` | Render the full storyboard with synced voiceover subtitles |
| `vidcine_get_render_status` / `vidcine_export_srt` | `storyboard:read` | Track render progress and export timed `.SRT` subtitles |

## Local Validation & Installation

```bash
# Validate strictly against the Antigravity Plugin schema
agy plugin validate --strict ./flowstudio-plugin

# Install locally and verify
agy plugin install ./flowstudio-plugin
agy plugin list
```

## License

MIT Open Source — maintained by [VidCine](https://vidcine.com/flowstudio).
