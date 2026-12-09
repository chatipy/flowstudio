# Deploying VidCine Flow Studio on GitHub + Netlify (`vidcine.com/flowstudio`)

This project is pre-configured for zero-API-key deployment from **GitHub** to **Netlify** at **`https://vidcine.com/flowstudio`**, including both the React/Vite studio frontend and the Express/MCP backend running on Netlify Functions.

## 1. Push the Project to GitHub

From your local clone (or after downloading/exporting the workspace):

```bash
git init
git add .
git commit -m "Initial open-source release of VidCine Flow Studio"
git branch -M main
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/vidcine-flow-studio.git
git push -u origin main
```

GitHub Actions (`.github/workflows/ci.yml`) will automatically verify TypeScript (`npm run lint`) and the `/flowstudio/` production build (`npm run build:netlify`) on every push.

## 2. Deploy on Netlify from GitHub

1. Sign in to [Netlify](https://app.netlify.com/) and click **Add new site → Import an existing project**.
2. Choose **GitHub** and select your `vidcine-flow-studio` repository.
3. Netlify automatically reads `netlify.toml` with these exact settings:
   - **Build command:** `npm run build:netlify`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions`
   - **Environment variables (already in `netlify.toml`, zero API keys needed):**
     - `VITE_BASE_PATH=/flowstudio/`
     - `APP_URL=https://vidcine.com/flowstudio`
4. Click **Deploy site**. Once live, verify your deployment at `https://<your-netlify-site>.netlify.app/flowstudio/`.

## 3. Connect `https://vidcine.com/flowstudio`

Choose the option that matches how `vidcine.com` is currently hosted:

### Option A — `vidcine.com` Already Hosts a Separate Main Website on Netlify (Recommended for Subpath)

Keep your main site at `vidcine.com` and proxy `/flowstudio` directly to this Netlify site by adding these two rules to your **main `vidcine.com` site's `netlify.toml`** (before any catch-all `/*` rule):

```toml
[[redirects]]
  from = "/flowstudio"
  to = "https://<YOUR-FLOWSTUDIO-SITE>.netlify.app/flowstudio/"
  status = 200
  force = true

[[redirects]]
  from = "/flowstudio/*"
  to = "https://<YOUR-FLOWSTUDIO-SITE>.netlify.app/flowstudio/:splat"
  status = 200
  force = true
```

*(If `vidcine.com` is hosted on Cloudflare, Nginx, or Vercel instead of Netlify, add an equivalent reverse-proxy rule forwarding `/flowstudio` and `/flowstudio/*` to `https://<YOUR-FLOWSTUDIO-SITE>.netlify.app/flowstudio/$1`.)*

### Option B — Point `vidcine.com` Directly to This Netlify Site

1. In Netlify, open **Domain management → Add a domain** and add `vidcine.com`.
2. Update your DNS records as instructed by Netlify and enable automatic HTTPS.
3. Visiting `https://vidcine.com/flowstudio` loads the studio directly (and `https://vidcine.com/` automatically redirects to `/flowstudio/`).

## 4. Connecting MCP Agents to Your Live Netlify URL

Once live at `https://vidcine.com/flowstudio`, your Streamable HTTP MCP endpoint is:

```text
https://vidcine.com/flowstudio/api/mcp
```

Open **Agent Connectors → MCP Setup** inside the live studio to download pre-configured JSON files for Claude Code, Antigravity, OpenAI Codex, and Grok pointing directly at `https://vidcine.com/flowstudio/api/mcp`.

> **Note on Serverless State:** Netlify Functions run statelessly per invocation, so in-memory connector tokens and live SSE streams are best suited for local self-hosting (`npm run dev` / `npm start`) or persistent Node hosting, while all offline storyboard planning, canvas video rendering, voiceover subtitles, `.SRT` export, and MCP manifest/endpoint testing run seamlessly on Netlify.
