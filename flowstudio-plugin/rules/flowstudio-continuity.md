---
description: Continuity, pacing, and security rules when orchestrating Flow Studio projects via Antigravity MCP tools.
---

# Flow Studio Continuity & Production Rules

1. **Preserve Active Continuity**: Always call `vidcine_get_storyboard` before adding or editing beats on an existing project so recurring characters, style presets, and aspect ratios stay consistent.
2. **Never Hardcode Tokens**: Never commit or paste live `vc_live_*` Flow Studio bearer tokens into version-controlled files (`mcp_config.json`, `plugin.json`, or source code). Always reference `${FLOW_STUDIO_TOKEN}` in shared configs.
3. **Keep Voiceover Pacing Natural**: Keep each beat's voiceover concise enough to be spoken comfortably within its duration (`2–20` seconds, ideally `4–8` seconds per shot).
4. **Keep On-Screen Titles Punchy**: Limit `onScreenText` overlays to 2–5 high-contrast words so kinetic typography remains readable across `16:9`, `9:16`, `1:1`, and `4:5` aspect ratios.
5. **Confirm Live Studio Canvas Before Rendering**: Remind the user to keep `https://vidcine.com/flowstudio` open when calling `vidcine_render_storyboard` so incoming jobs render immediately on the browser canvas.
