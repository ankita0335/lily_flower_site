# DivvaCodes — Interactive 3D Bloom

A procedural, real-time 3D flower (Three.js + GSAP). No code, repo links or developer info are shown on the public site.

## Structure

```
index.html            page shell and UI text
src/main.js           scene, lighting, camera, timeline, interaction
src/flower.js         procedural flower: stem, leaves, morphing petals, stamens
src/particles.js      GPU shader particles (ambient + click burst)
src/audio.js          generated ambient pad and chimes (no audio files)
src/style.css         layout, glass UI, CSS fallback flower
public/favicon.svg    icon
public/_headers       security headers (Netlify / Cloudflare Pages)
vercel.json           security headers (Vercel)
```

## Run locally

```bash
cd ~/DivvaCodes
npm install
npm run dev          # http://localhost:5173 (also on your LAN for phone testing)
npm run build        # outputs dist/ (no source maps)
npm run preview
```

## Deploy

Deploy only the built `dist/` output, or connect the private repo to a host (the host reads it privately; visitors never see it).

- Vercel / Netlify / Cloudflare Pages: import the private GitHub repo, build command `npm run build`, output directory `dist`.
- Or upload manually: `npm run build`, then drag the `dist` folder into Netlify Drop, or run `npx vercel --prod` / `npx wrangler pages deploy dist`.

## Keep the repo private

1. On GitHub, create the repo with visibility Private (Settings > General > Danger Zone > Change visibility if needed).
2. Never link the repo from the site (none is linked now).
3. `.gitignore` excludes `.env*`, `dist`, `node_modules`, `*.map`. Do not commit secrets.
4. Source maps are disabled in `vite.config.js`.

Note: any JavaScript that runs in a browser can be downloaded by visitors. The build is minified, but this is not secrecy. Put anything truly confidential (algorithms, keys) on a server/API and call it from the site. This project has no such logic.

## Interaction

- Move the mouse or drag a finger to rotate and parallax.
- Click or tap the flower for a particle burst.
- "Bloom again" replays the sequence; "Skip" fast-forwards it.
- The speaker button toggles generated ambient sound (off by default).
- Respects `prefers-reduced-motion` (shows the final state, minimal motion).
- Without WebGL, a CSS-only flower animation is shown.
- Quality auto-lowers (resolution, then bloom) if frames run slow.

## External assets and dependencies

- `three` (3D), `gsap` (timeline), `vite` (build, dev only)
- `@fontsource/cormorant-garamond`, `@fontsource/jost` (self-hosted fonts, OFL licence)
- No images, 3D models, audio files or CDN requests.
