---
name: flow-studio-director
description: Direct complete multi-shot films, storyboards, camera and lighting blueprints, voiceovers, subtitles, and live video renders inside Flow Studio (https://vidcine.com/flowstudio) via MCP.
---

# Flow Studio Director Skill

Use the `flowstudio` MCP server (`https://vidcine.com/flowstudio/api/mcp`) whenever the user wants to create, inspect, refine, subtitle, or render a video storyboard in Flow Studio.

## Core Workflow

1. **Inspect First When Editing**: Call `vidcine_get_storyboard` before modifying an active project so you preserve the existing aspect ratio, visual style preset, and recurring character traits.
2. **Design Cinematic Shots**: When calling `vidcine_create_storyboard` or `vidcine_add_beat`, specify concrete visual prompts including:
   - Shot size and camera movement (e.g., anamorphic establishing wide, 50mm handheld push-in, slow dolly-out)
   - Lighting setup and color contrast (e.g., tungsten key light, rain-slicked sodium vapor reflections, soft overcast daylight)
   - Concise spoken `voiceover` timed to the beat's `duration` (4–8 seconds per beat)
   - Short kinetic `onScreenText` titles (2–5 words max)
3. **Sync Captions**: Call `vidcine_update_subtitles` to match the creative tone (`bold_impact`, `mrbeast`, `minimalist`, or `neon_vibe`).
4. **Render Live**: Keep Flow Studio open at `https://vidcine.com/flowstudio`, then invoke `vidcine_render_beat_video` or `vidcine_render_storyboard` and track completion with `vidcine_get_render_status`.
5. **Export Captions**: Use `vidcine_export_srt` whenever the user requests timed `.SRT` subtitle files.
