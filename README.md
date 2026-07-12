# Mohamed Uvaish V — Portfolio

Personal portfolio site. Design language takes cues from [squareme.si](https://squareme.si),
rebuilt from scratch and filled with my own résumé content, projects and motion work.

---

## Running it locally

Static site, no build step.

```bash
# either just open index.html, or serve it locally:
python3 -m http.server 8000      # then visit http://localhost:8000
```

Slick, AOS, GSAP, ScrollTrigger, Lenis and Three.js load from CDN, so it needs an internet
connection. Metropolis is self-hosted from `fonts/Webfonts/`.

## Deploying to GitHub Pages

```bash
git init
git add .
git commit -m "Portfolio"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
# GitHub → Settings → Pages → Source: main / root
```

Live at `https://<you>.github.io/<repo>/`.

---

## Structure

```
index.html              single page, all sections + dialogs
css/style.css           design tokens + base layout/components
css/enhance.css          motion layer: 3D hero, tilt cards, glows, scroll reveals
js/main.js               jQuery choreography — loader, cursor, sliders, nav, dialogs
js/enhance.js            GSAP + ScrollTrigger + Lenis + Three.js motion engine
fonts/Webfonts/        self-hosted Metropolis woff2 files
images/                  project screenshots + profile photo
```

## Stack

jQuery, Slick, AOS and Vivus handle the base layout choreography (loader phases, sliders,
line-draw signature). Layered on top: GSAP + ScrollTrigger for scroll-linked reveals and
parallax, Lenis for smooth scrolling, and Three.js for the interactive hero. Everything
respects `prefers-reduced-motion`, degrades on low-end devices, and a `<noscript>` fallback
reveals all content if JS fails.

## Design tokens

| Token | Value | Role |
|---|---|---|
| `--ink` | `#12110c` | near-black, primary text |
| `--pink` | `#f6bbd4` | signature soft-pink accent |
| `--pink-deep` | `#cf5dab` | accent on light backgrounds |
| `--paper` | `#f2f2f2` | page background |

Type: *Metropolis* (500/600/700/800) for structure, *Permanent Marker* for the hand-drawn
signature accent, *Source Code Pro* for mono labels.

## Quick edit map

| Want to change… | Where |
|---|---|
| Colors / fonts / spacing | `:root` in `css/style.css` |
| Hero headline & lead | `#main-content` in `index.html` |
| Project cards | the `projects` array in the `<script>` at the bottom of `#work` |
| Motion timings | `initGSAP`/`initLenis` in `js/enhance.js`, loader timeouts in `js/main.js` |
| The hero signature line-draw | inline `<svg id="hero-sig">` |
