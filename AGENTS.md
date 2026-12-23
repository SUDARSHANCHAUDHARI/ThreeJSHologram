# ThreeJSHologram Repository Instructions

## Scope

ThreeJSHologram is a single static page, `index.html`, plus five files in `textures/` (four textures and one HDR), with no build step. Its runtime is three.js r170 (ES modules from jsDelivr through an import map, pinned to an exact version) and Google Fonts. Do not add a framework, bundler, backend or analytics unless the project owner explicitly asks.

## Behavior contracts

- `beamFit` makes the beam a cone from the lens tangent to the planet. Its tangent point must lie on the sphere, and the cone side must be perpendicular to the radius there.
- `flicker` returns exactly 1 when Flicker is 0, never drops below about 0.48, and dropouts stay rare (about one every 30 seconds).
- The composer's buffer is supplied by the page, with `samples: COMPOSER_SAMPLES` (4) and `HalfFloatType`. Every pass draws into that buffer and never into the canvas, so the renderer's `antialias: true` does nothing for the scene; dropping the supplied buffer takes all antialiasing away. Keep `HalfFloatType` for the bloom pass's headroom.
- Shader maths must stay NaN-free: clamp every `pow` base to be non-negative and keep `smoothstep` edges apart. A single NaN pixel becomes a black block after the bloom pass.
- No `smoothstep` may have `edge0 >= edge1`: GLSL ES leaves that undefined, whatever the drivers you can test on happen to do. Write a falling ramp as `1.0 - smoothstep(lo, hi, x)`. `checks/view-check.mjs` scans for it.
- `resize()` reframes without discarding the viewer's zoom: it scales the current distance by the change in framing distance, and clamps the framing distance *before* using it as the ratio's reference, or a phone whose portrait framing is clipped by `maxDistance` comes back from a rotation at the wrong distance. The first call frames absolutely, because the camera starts 7.355 from the target rather than at the framing distance.
- The canvas is focusable (`tabindex="0"`), so it has a `keydown` handler: arrows orbit, `+`/`-` zoom, through the same spherical coordinates and the same clamps as a drag. `OrbitControls`' own key support only pans, and panning is disabled here.
- Materials and lights copy their colour when made; the frame loop copies the chosen tint into each of them.
- The textures load from `textures/` by relative path; keep them next to `index.html`: `earth_specular_2048.jpg`, `hardwood2_diffuse.jpg`, `hardwood2_bump.jpg`, `hardwood2_roughness.jpg` and `vintage_measuring_lab_1k.hdr.b64.txt`.
- The room light is the Poly Haven `vintage_measuring_lab` HDR, stored as base64 text, decoded to a blob and loaded with `RGBELoader` as `scene.environment` (intensity 0.1) and a blurred `scene.background`. No `RoomEnvironment` and no fog.
- `WINDOW`, the shadow light's direction, is the centre of the HDR's brightest 0.05% of pixels. If the HDR changes, recompute it.
- Shadow softness comes from `PCFSoftShadowMap`'s own fixed one-texel kernel. Do not set `shadow.radius` on the lamp: r170 ignores it under that filter. Widening the shadows means changing `shadowMap.type`, which changes the approved look.
- The hamburger button opens and closes the settings with correct `aria-expanded`.
- `prefers-reduced-motion` stops the spin, flicker and scan movement, and shows the hologram at once.
- When WebGL is unavailable, the page shows the `#nogl` message instead of a blank screen.
- The owner approved the current look on 2026-11-11. Change it only when asked, one part at a time.

## Deployment and visit counter

The site is served by the shared `threejs-sites` Cloudflare Worker, deployed from the `stl-edge` repository. The Worker answers `/api/visits` and holds the D1 binding `DB` (database `sudarshantechlabs-visits`); this page counts in the row `hologram`. `functions/api/visits.js` is the older Cloudflare Pages version of the endpoint, kept but not deployed: changing it does not change the live site.

## Verification

Syntax-check the module script before committing:

```sh
awk '/<script type="module">/{f=1;next}/<\/script>/{f=0}f' index.html > /tmp/hologram-check.mjs && node --check /tmp/hologram-check.mjs
```

Fetch the three.js r170 files the Node checks import into `checks/vendor/` (gitignored), from the repository root:

```sh
curl -fsSL --create-dirs https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js -o checks/vendor/three.module.js
curl -fsSL https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/RGBELoader.js | sed "s#from 'three';#from './three.module.js';#" > checks/vendor/RGBELoader.js
for n in EffectComposer Pass ShaderPass MaskPass; do
  curl -fsSL "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/$n.js" \
    | sed -e "s#from 'three'#from './three.module.js'#" -e "s#from '../shaders/CopyShader.js'#from './CopyShader.js'#" > "checks/vendor/$n.js"
done
curl -fsSL https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/shaders/CopyShader.js -o checks/vendor/CopyShader.js
```

Then run each check and its control:

```sh
node checks/holo-check.mjs              # exit 0: beamFit known answers (apex 0, centre 2, radius 1 gives height 1.5 and radius √3/2), flicker range and dropout rate
node checks/holo-check.mjs --control    # exit 1: a wrong tangent length must fail
node checks/light-check.mjs             # exit 0: HDR decodes 2:1, no RoomEnvironment or fog, all five texture files present, WINDOW within 0.5° of the HDR's brightest window
node checks/light-check.mjs --control   # exit 1: reading the photo upside down must fail
node checks/post-check.mjs              # exit 0: r170's default composer buffer has samples 0, and the page's own buffer has 4x MSAA on both halves, kept through a resize
node checks/post-check.mjs --control    # exit 1: the supplied buffer stripped, falling back to the default with no MSAA
node checks/view-check.mjs              # exit 0: a resize keeps the zoom, a rotation still reframes, all 8 keys move the camera inside the mouse's clamps, no reversed smoothstep
node checks/view-check.mjs --control    # exit 1: the old setLength(d) resize, which throws a 4.0 zoom back to 7.4
node checks/view-check.mjs --control-keys   # exit 1: the key table emptied, leaving a focus stop that does nothing
```

`view-check.mjs` builds the real `OrbitControls` against a stub element — its constructor only needs listeners — and runs the page's own framing rule, resize body and key table, so it fails if any of them changes. It needs `checks/vendor/OrbitControls.js`:

```sh
curl -fsSL https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js | sed -e "s#from 'three'#from './three.module.js'#" > checks/vendor/OrbitControls.js
```

`post-check.mjs` builds the real r170 `EffectComposer` with a stub renderer — its constructor needs nothing from the GPU — and runs the page's own post section, cut from `index.html` down to the first `addPass`. Keep the `/* ---------- post ---------- */` section comment, and build the composer before adding any pass.

A shader or WebGL error does not show up in these checks. It only appears in the browser console, so serve the folder (`python3 -m http.server -b 127.0.0.1`) and ask the owner to confirm the render. The bind address is not optional: `http.server` listens on every interface by default and serves dot-directories, so without it anyone on the same network can read the whole repository folder, generated local state and caches included. Do not use browser automation, screenshots, recordings or traces unless the project owner explicitly authorizes that exact action in the current request.

## Repository safety

- Use `SUDARSHANCHAUDHARI <sunny.sudarshan@gmail.com>` for Git operations.
- Stage files explicitly; do not use `git add .`.
- Never commit `.env*`, credentials, private keys, host-local state, or generated caches.
- This repository is **public**: the project owner approved public visibility on 2026-12-04. Everything committed here is world-readable, so never add anything that should not be.
- Do not add GitHub Actions workflows.

## Open code-review findings (2026-11-12)

Found by reading the code on 2026-11-12. The struck-through items were fixed on 2026-12-04 and their fixes were confirmed still present in the code on 2026-12-23; the first item records behaviour, not a defect. Nothing here has been confirmed on screen by the owner. Fix only what he confirms on screen. "Verified" means checked in the code and r170 source; the rest are reviewer findings or suspicions not yet seen in a browser.

- Intended flicker is time-based, stops under reduced motion and stays far below 3 flashes per second.
- ~~Flicker, medium (verified): EffectComposer target has no MSAA, so thin rings and beam edges are jagged and crawl, and bloom spreads the sparkle.~~ **Fixed 2026-12-04, still to be confirmed on screen.** Confirmed against the real r170 module first: `new EffectComposer(renderer)` builds its buffer as `new WebGLRenderTarget(w, h, { type: HalfFloatType })` and `WebGLRenderTarget` defaults `samples` to 0, so the page had no MSAA anywhere — the renderer's `antialias: true` only covered the final blit. The page now supplies the buffer with `samples: 4`. Covered by `checks/post-check.mjs`, with `--control`. Whether the crawl is gone **on screen** is not settled: no check here rasterises anything.
- ~~Low: every resize resets the zoom; canvas has tabindex but no key handling; `smoothstep(0.08, 0.0, ...)` has reversed edges (undefined in GLSL).~~ **All three fixed 2026-12-04.** The resize called `setLength(d)` unconditionally, so any pinch was undone — and on a phone the address bar sliding in and out fires `resize`, so merely scrolling reset the view; it now scales by the change in framing distance, so an un-zoomed viewer still lands exactly on the framing distance and a zoomed one keeps their zoom relative to it. The focusable canvas now has arrow keys and `+`/`-`, obeying the same distance and polar clamps as the mouse; a focus stop that does nothing is worse than not being focusable. The reveal edge is `1 - smoothstep(0.0, 0.08, ...)`, since GLSL ES leaves `smoothstep` undefined when `edge0 >= edge1`. Covered by `checks/view-check.mjs`, with `--control` and `--control-keys`.
- ~~Low (verified): `shadow.radius` does nothing with `PCFSoftShadowMap` in r170; the soft branch never reads `shadowRadius`.~~ **Fixed 2026-12-04.** Confirmed in the r170 shader: `getShadow`'s `SHADOWMAP_TYPE_PCF_SOFT` branch uses a bare `texelSize` and never reads `shadowRadius`, which appears only in the `SHADOWMAP_TYPE_PCF` branch. The dead line was deleted and a comment left in its place.
- ~~Low: `RGBELoader().load` has no onError, so a failed HDR shows no message and the blob URL is never revoked.~~ **Fixed 2026-12-04.** The fetch's own `.catch` cannot see a loader failure, so a bad decode was silent and the blob URL leaked. The handler revokes the URL and says the plinth will not reflect the room.
