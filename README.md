# ThreeJSHologram

**Live demo:** https://hologram-three.sudarshantechlabs.com

![License: MIT](https://img.shields.io/badge/license-MIT-green) ![three.js r170](https://img.shields.io/badge/three.js-r170-black) ![WebGL](https://img.shields.io/badge/platform-WebGL-blue)

> A small projector on a wooden desk in a dark room casts a turning hologram of Earth, with scan lines, flicker and light spilling onto the wood, rendered live with three.js.

ThreeJSHologram is a single-page WebGL piece. A beam of light rises from a projector's lens and opens into a glowing, see-through Earth that turns slowly, with an orbit ring and a small moon. It is for anyone who likes sci-fi holograms and wants to walk around one in a browser.

## Screenshots

![ThreeJSHologram screenshot 1](screenshots/screenshot-1.jpg)
![ThreeJSHologram screenshot 2](screenshots/screenshot-2.jpg)
![ThreeJSHologram screenshot 3](screenshots/screenshot-3.jpg)
![ThreeJSHologram screenshot 4](screenshots/screenshot-4.jpg)
![ThreeJSHologram screenshot 5](screenshots/screenshot-5.jpg)

## Overview

The planet is a sphere drawn with its own shader and additive blending, so it glows and the far side shows faintly through the front. The continents come from a real ocean mask of Earth and are drawn as dots, with a latitude and longitude grid on top. A bloom pass adds the glow, and a coloured point light plus a soft light pool make the projection light the desk. There is no model file, no npm install and no build step.

## Features

- A turning hologram of Earth with dotted continents, a grid, a bright edge and a faint far side.
- A beam of light from the lens that just touches the planet.
- Moving scan lines, a slow sweep band, a gentle shimmer and a rare short dropout with a sideways tear.
- The hologram builds up from the lens when it switches on, and folds away when it switches off.
- An orbit ring with a small moon.
- Light from the hologram spills onto a dark wooden desk.
- The dark room is a real photographed laboratory, turned right down: its windows and lamps show in the projector's metal and the varnished desk, and stand softly blurred behind the scene.
- Drag to look around; scroll or pinch to zoom.
- A hamburger button opens the settings: **Power** on/off, **Colour** (cyan, amber or green), and sliders for **Spin**, **Flicker**, **Scan lines** and **Glow**.
- Reduced-motion support: with `prefers-reduced-motion`, the spin, flicker and scan movement stop and the hologram appears at once.
- A plain message instead of a blank screen when WebGL is not available.

## Usage

Open the page through any static file server. The page fetches its HDR and textures from the `textures/` folder, so opening `index.html` straight from disk does not work:

```sh
git clone https://github.com/SUDARSHANCHAUDHARI/ThreeJSHologram.git
cd ThreeJSHologram
python3 -m http.server 8080
# open http://localhost:8080
```

Requirements: a current browser with WebGL 2 and an internet connection. three.js and the fonts load from a CDN.

## How It Works

- **The beam.** `beamFit` makes the beam a cone with its apex at the lens that just touches the planet. For an apex at distance `d` below the centre of a sphere of radius `R`, the tangent circle sits `(d² − R²)/d` above the apex with radius `R·√(d² − R²)/d`.
- **The planet.** A `ShaderMaterial` reads the ocean mask, draws land as anti-aliased dots and the grid with `fwidth`, adds a Fresnel edge, and multiplies everything by the scan lines.
- **Switching on.** A reveal height rises from the lens to the top of the planet; fragments above it are discarded, and a bright band marks the edge while it builds.
- **Flicker.** `flicker` returns a brightness between about 0.5 and 1: a slow shimmer plus a dropout in about 0.4% of eighth-second slots, roughly one every 30 seconds.
- **The room.** A 360° HDR photo of an old instrument lab (Poly Haven "Vintage Measuring Lab") is the environment at 0.1 strength and the blurred background. It is stored as base64 text in `textures/` and decoded by `RGBELoader` from a blob. The shadow-casting light comes from the photo's brightest window, 43° up.
- **Safe shader maths.** Every `pow` base and `smoothstep` edge is clamped. Some GPUs return NaN for these out-of-range inputs, and the bloom pass would smear a single NaN pixel into a black block.

## Tech Stack

- [three.js](https://threejs.org/) r170, loaded as ES modules from jsDelivr through an import map
- `ShaderMaterial` with additive blending, `OrbitControls`, `EffectComposer` with `UnrealBloomPass` and `OutputPass`, `RGBELoader`
- WebGL 2 and GLSL
- HTML and CSS, no framework and no build step
- Fonts: Chakra Petch and IBM Plex Mono from Google Fonts
- Textures from the [three.js examples](https://github.com/mrdoob/three.js/tree/r170/examples/textures) (MIT): `planets/earth_specular_2048.jpg` as the ocean mask, and `hardwood2` colour, bump and roughness maps for the desk
- HDRI from [Poly Haven](https://polyhaven.com/a/vintage_measuring_lab) (CC0): `vintage_measuring_lab` at 1k, as `textures/vintage_measuring_lab_1k.hdr.b64.txt`

## Deployment

Served by the shared **threejs-sites** Cloudflare Worker at
**https://hologram-three.sudarshantechlabs.com**. A push to `main` does not deploy: after a change, redeploy from the `stl-edge` repo.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Build command | (empty, there is no build) |
| Build output directory | `/` |

`_headers` adds the security headers. There is no `_redirects`: it is one page with no routes.

**Visit counter.** `functions/api/visits.js` is a Cloudflare Pages Function at `/api/visits` (GET reads, POST adds one). The page counts one visit per browser per day and shows the total in the top-right corner. The count is stored in the shared D1 database `sudarshantechlabs-visits`, bound to the Pages project as `DB`, in the row `hologram`; the table creates itself. Without the binding, or on a local server, the counter simply stays hidden.

## License

MIT © 2026 Sudarshan Kishor Chaudhari (SudarshanTechLabs) — see [LICENSE](LICENSE). The `earth_specular` and `hardwood2` textures in `textures/` come from the three.js repository and keep its MIT license. The `vintage_measuring_lab` HDRI comes from Poly Haven and is CC0.

---

## About

I'm Sudarshan Kishor Chaudhari, a Senior Quality Engineer, Test Automation specialist, and AI systems builder based in Bangkok, Thailand.

I have 13+ years of experience in software quality engineering, working across SaaS, fintech, gaming, web, mobile, cloud, and digital signage platforms. My background combines hands-on test automation with QA leadership, test strategy, CI/CD, release quality, production investigation, and cross-platform validation.

Alongside my professional QA career, I run [SudarshanTechLabs](https://sudarshantechlabs.com/), my independent engineering and product lab where I design, build, test, and ship software across Android, web, AI, cybersecurity, developer tooling, and cross-platform applications.

### What I work on

- ⚙️ **Quality Engineering & Test Automation** — Playwright, Selenium, Cypress, Appium, API testing, automation frameworks, end-to-end testing, CI/CD, release gates, GitHub Actions, risk-based testing, and production validation
- 🤖 **AI Systems & Automation** — AI agents, multi-agent orchestration, MCP servers, AI-assisted QA, prompt tooling, developer workflows, automation systems, and Claude Code plugins
- 📱 **Mobile & Cross-Platform Applications** — Android applications built with Kotlin and Jetpack Compose, Google Play releases, automated build and publishing pipelines, and cross-platform development spanning iOS, web, Windows, and macOS
- 🌐 **Web Applications & Platforms** — Full-stack applications using Next.js, TypeScript, Firebase, Cloudflare, REST APIs, and modern web infrastructure
- 🛠️ **Developer Tooling & CLI Engineering** — Rust, Python, TypeScript, CLI utilities, multi-repository tooling, build automation, release tooling, and engineering productivity systems
- 🛡️ **Cybersecurity & Observability** — Threat detection, log analysis, security auditing, vulnerability assessment, monitoring, and security-focused developer tools
- 📺 **Digital Signage & Device Platforms** — Content validation, playback testing, device compatibility, production investigation, monitoring, and QA across diverse hardware and operating-system environments

My work sits at the intersection of quality engineering, automation, AI, and software development. I approach products with a QA mindset from the beginning: understanding failure modes, designing for testability, automating repetitive work, and building release confidence into the engineering process.

Through SudarshanTechLabs, I also build products and tools from idea to production, covering architecture, development, testing, CI/CD, release automation, monitoring, and ongoing maintenance.

🌐 [sudarshantechlabs.com](https://sudarshantechlabs.com/) · 💼 [LinkedIn](https://linkedin.com/in/sudarshan-chaudhari) · 🐙 [GitHub](https://github.com/SUDARSHANCHAUDHARI) · ✉️ [sunny.sudarshan@gmail.com](mailto:sunny.sudarshan@gmail.com)
