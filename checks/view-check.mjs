// Known-answer check for index.html's view handling, built on the real OrbitControls and camera.
//
//  1. A resize must not throw away the viewer's zoom. The old resize() called setLength(d) on every
//     call, so any pinch or scroll was undone -- and on a phone the address bar sliding in and out
//     fires resize, so merely scrolling the page could reset the view. The first call must still frame
//     absolutely, because the camera starts 7.355 from the target and the framing distance is 7.4.
//  2. Rotating the phone must still reframe: someone who has not zoomed lands exactly on the new
//     framing distance, and someone who has keeps their zoom relative to it, clamped to the controls'
//     own limits.
//  3. The keyboard must actually move the view, within the same clamps as the mouse, because the canvas
//     is focusable. Every key in the page's own table is driven and must change something.
//  4. The reveal edge must not use a reversed smoothstep: the GLSL ES spec leaves smoothstep undefined
//     when edge0 >= edge1.
//
// The `new Function` calls below run the page's own resize body and key table, read from this
// repository's index.html -- the same mechanism post-check.mjs already uses. Retyping them here would
// let the check drift from the page, which is the fault it exists to prevent.
//
// Usage, from the repository root: node checks/view-check.mjs [--control] [--control-keys]
// --control restores the old setLength(d) resize and must fail.
// --control-keys empties the key table and must fail.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const control = process.argv.includes('--control');
const controlKeys = process.argv.includes('--control-keys');

/* ---------- 4: the shader edge ---------- */
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
const reversed = [...code.matchAll(/smoothstep\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,/g)].filter((m) => Number(m[1]) >= Number(m[2]));
assert.equal(reversed.length, 0, `${reversed.length} smoothstep call(s) have edge0 >= edge1, which GLSL ES leaves undefined: ${reversed.map((m) => m[0]).join(', ')}`);
assert.ok(code.includes('(1.0 - smoothstep(0.0, 0.08, y - vY))'), 'the reveal edge is no longer the ascending smoothstep this check expects');
console.log('shader ok: no reversed smoothstep; the reveal edge is 1 - smoothstep(0.0, 0.08, ...)');

/* ---------- a real camera and controls, no GPU needed ---------- */
// OrbitControls needs a DOM element only for listeners; a stub with the four methods it calls is enough.
const stubEl = {
  addEventListener() {}, removeEventListener() {},
  setPointerCapture() {}, releasePointerCapture() {},
  getRootNode: () => ({ addEventListener() {}, removeEventListener() {} }),
  style: {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
  clientWidth: 1280, clientHeight: 720,
};
function build() {
  const camera = new THREE.PerspectiveCamera(42, 1280 / 720, 0.1, 100);
  camera.position.set(0, 3.0, 7.2);
  const controls = new OrbitControls(camera, stubEl);
  controls.target.set(0, 1.5, 0);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 3.2;
  controls.maxDistance = 12;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.48;
  return { camera, controls };
}

/* ---------- the page's own resize distance rule ---------- */
// Cut the framing helper and the distance lines out of resize(), leaving out the renderer and composer.
const framingSrc = src.match(/const framingDist = [^\n]+\n(?:\/\/[^\n]*\n)*let lastFraming = 0;/);
assert.ok(framingSrc, 'framingDist and lastFraming are not in index.html in the form this check reads');
const resizeBody = src.slice(src.indexOf('function resize() {'), src.indexOf('window.addEventListener(\'resize\', resize)'));
const FRAMING_LINE = 'const framing = THREE.MathUtils.clamp(framingDist(aspect), controls.minDistance, controls.maxDistance);';
for (const line of [FRAMING_LINE, 'lastFraming = framing;']) {
  assert.ok(resizeBody.includes(line), `resize() no longer contains: ${line}`);
}

// Rebuild just the distance part of resize, from the page's own text, with the GPU lines dropped.
const distLines = control
  ? 'camera.position.sub(controls.target).setLength(framingDist(aspect)).add(controls.target);'
  : resizeBody.slice(resizeBody.indexOf(FRAMING_LINE), resizeBody.lastIndexOf('camera.updateProjectionMatrix();'));
const makeResize = new Function('THREE', 'camera', 'controls', `
  ${framingSrc[0]}
  return function resize(w, h) {
    const aspect = w / h;
    camera.aspect = aspect;
    ${distLines}
    camera.updateProjectionMatrix();
  };
`);

/* ---------- 1: a resize keeps the zoom ---------- */
{
  const { camera, controls } = build();
  const resize = makeResize(THREE, camera, controls);
  resize(1280, 720);
  const framed = camera.position.distanceTo(controls.target);
  assert.ok(Math.abs(framed - 7.4) < 1e-9, `the first resize framed at ${framed.toFixed(4)}, not the 7.4 the page has always opened on`);

  // The viewer pinches in, then the address bar slides away and fires a resize at the same aspect.
  camera.position.sub(controls.target).setLength(4.0).add(controls.target);
  resize(1280, 720);
  const after = camera.position.distanceTo(controls.target);
  console.log(`same-aspect resize after zooming to 4.000: now ${after.toFixed(4)}`);
  assert.ok(Math.abs(after - 4.0) < 1e-9, `a resize at an unchanged aspect moved the camera from 4.000 to ${after.toFixed(4)}, throwing the zoom away`);
}

/* ---------- 2: rotating the phone still reframes ---------- */
{
  const { camera, controls } = build();
  const resize = makeResize(THREE, camera, controls);
  resize(390, 844);                                   // portrait phone
  const portrait = camera.position.distanceTo(controls.target);
  const want = 7.4 / Math.pow(390 / 844, 0.7);
  assert.ok(Math.abs(portrait - Math.min(want, 12)) < 1e-9, `portrait framed at ${portrait.toFixed(4)}, expected ${Math.min(want, 12).toFixed(4)}`);
  console.log(`portrait 390x844 frames at ${portrait.toFixed(4)} (clamped from ${want.toFixed(4)})`);

  resize(844, 390);                                   // turned to landscape, never zoomed
  const landscape = camera.position.distanceTo(controls.target);
  console.log(`turned to landscape: ${landscape.toFixed(4)}`);
  assert.ok(Math.abs(landscape - 7.4) < 1e-9, `turning an un-zoomed phone to landscape gave ${landscape.toFixed(4)}, not the 7.4 framing distance`);

  // Zoomed in, then turned: the zoom is kept relative to the framing, and clamped.
  camera.position.sub(controls.target).setLength(4.0).add(controls.target);
  resize(390, 844);
  const kept = camera.position.distanceTo(controls.target);
  const expect = THREE.MathUtils.clamp(4.0 * (Math.min(want, 12) / 7.4), 3.2, 12);
  console.log(`zoomed to 4.000 then turned to portrait: ${kept.toFixed(4)} (expected ${expect.toFixed(4)})`);
  assert.ok(Math.abs(kept - expect) < 1e-9, `kept ${kept.toFixed(4)}, expected ${expect.toFixed(4)}`);
  assert.ok(kept > 4.0, 'turning to portrait should still pull back, relative to the zoom');
}

/* ---------- 3: the keyboard moves the view ---------- */
{
  const { camera, controls } = build();
  const resize = makeResize(THREE, camera, controls);
  resize(1280, 720);

  // The page's own key table and nudge body.
  const keysSrc = src.slice(src.indexOf('const KEY_TURN ='), src.indexOf('canvas.addEventListener(\'keydown\''));
  for (const line of ['keySph.theta += dTheta;', 'controls.update();']) {
    assert.ok(keysSrc.includes(line), `the keyboard block no longer contains: ${line}`);
  }
  const { nudgeView, VIEW_KEYS } = new Function('THREE', 'camera', 'controls', 'hint', `
    ${keysSrc}
    return { nudgeView, VIEW_KEYS };
  `)(THREE, camera, controls, { classList: { add() {} } });

  const table = controlKeys ? {} : VIEW_KEYS;
  const names = Object.keys(table);
  assert.ok(names.length >= 6, `only ${names.length} keys are bound; the canvas is focusable, so arrows and zoom must all work`);
  for (const key of names) {
    const before = camera.position.clone();
    nudgeView(...table[key]);
    const moved = camera.position.distanceTo(before);
    assert.ok(moved > 1e-6, `"${key}" moved the camera by ${moved.toExponential(2)}, so it does nothing`);
  }
  console.log(`keyboard ok: all ${names.length} bound keys move the camera`);

  // Every clamp the mouse obeys must hold for the keys too: drive each limit hard.
  for (let i = 0; i < 400; i++) nudgeView(0, -1, 1 / 1.1);
  let d = camera.position.distanceTo(controls.target);
  let sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  assert.ok(d >= 3.2 - 1e-9, `zooming in with the keyboard reached ${d.toFixed(4)}, inside minDistance 3.2`);
  assert.ok(sph.phi >= 0.35 - 1e-9, `the keyboard tilted to phi ${sph.phi.toFixed(4)}, above minPolarAngle 0.35`);
  for (let i = 0; i < 400; i++) nudgeView(0, 1, 1.1);
  d = camera.position.distanceTo(controls.target);
  sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  assert.ok(d <= 12 + 1e-9, `zooming out with the keyboard reached ${d.toFixed(4)}, past maxDistance 12`);
  assert.ok(sph.phi <= 1.48 + 1e-9, `the keyboard tilted to phi ${sph.phi.toFixed(4)}, below the desk at maxPolarAngle 1.48`);
  console.log(`clamps ok: keyboard held inside 3.2-12 and polar 0.35-1.48 (reached ${d.toFixed(3)}, phi ${sph.phi.toFixed(3)})`);
}

console.log('hologram view-check: all passed');
