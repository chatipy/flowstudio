# Publishing VidCine Flow Studio at `https://vidcine.com/flowstudio`

This repository is pre-configured for **`https://vidcine.com/flowstudio`** and currently deploys on Netlify at **`https://vidcineflowstudio.netlify.app`**.

All frontend assets, Vite bundles, and Express/MCP Netlify Functions build with `VITE_BASE_PATH=/flowstudio/` via `netlify.toml`.

---

## Step 1 — Push Latest Changes to GitHub

Push your latest commits to `main`. Netlify will automatically redeploy `vidcineflowstudio.netlify.app` with Node 22 and the `/flowstudio/` subpath rules:

- Verify live subpath directly on Netlify first:
  `https://vidcineflowstudio.netlify.app/flowstudio`

---

## Step 2 — Connect `https://vidcine.com/flowstudio` to `vidcineflowstudio.netlify.app`

Choose the option matching how **`vidcine.com`** is currently hosted:

### Option A — `vidcine.com` Hosts a Separate Main Site on Netlify (Recommended)

In your **main `vidcine.com` repository's `netlify.toml`**, add these two proxy rules **above** any `/*` catch-all rule:

```toml
[[redirects]]
  from = "/flowstudio"
  to = "https://vidcineflowstudio.netlify.app/flowstudio"
  status = 200
  force = true

[[redirects]]
  from = "/flowstudio/*"
  to = "https://vidcineflowstudio.netlify.app/flowstudio/:splat"
  status = 200
  force = true
```

*(If your main `vidcine.com` repo uses a `public/_redirects` file instead of `netlify.toml`, add these two lines at the very top of `_redirects`:)*

```text
/flowstudio    https://vidcineflowstudio.netlify.app/flowstudio         200!
/flowstudio/*  https://vidcineflowstudio.netlify.app/flowstudio/:splat  200!
```

Redeploy your main `vidcine.com` site — `https://vidcine.com/flowstudio` will now serve this app seamlessly under your domain with zero 404s.

### Option B — `vidcine.com` Is Hosted on Vercel

Add these rewrites to `vercel.json` in your main `vidcine.com` repo:

```json
{
  "rewrites": [
    {
      "source": "/flowstudio",
      "destination": "https://vidcineflowstudio.netlify.app/flowstudio"
    },
    {
      "source": "/flowstudio/:path*",
      "destination": "https://vidcineflowstudio.netlify.app/flowstudio/:path*"
    }
  ]
}
```

### Option C — `vidcine.com` Has No Separate Website (Attach Domain Directly)

1. Open **Netlify → `vidcineflowstudio` site → Domain management → Add a domain**.
2. Add `vidcine.com` and follow Netlify's DNS & automatic HTTPS setup.
3. Both `https://vidcine.com/flowstudio` and `https://vidcine.com/` will serve the studio directly.

---

## Step 3 — Verify Live Deployment

Once connected, verify these three URLs:

1. App UI: `https://vidcine.com/flowstudio`
2. API Health: `https://vidcine.com/flowstudio/api/health`
3. MCP Endpoint: `https://vidcine.com/flowstudio/api/mcp`
