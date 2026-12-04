// Known-answer check for the post chain in index.html, run against the real three.js r170
// EffectComposer. Everything this page draws goes into the composer's buffer and never into the
// canvas, so `antialias: true` on the renderer does nothing for it: the only antialiasing that can
// reach the rings and the beam is MSAA on that buffer. The composer's constructor needs nothing from
// the GPU -- only getPixelRatio, getSize and some plain objects -- so it can be built here with a
// stub renderer and inspected.
//
// 1. The default buffer, with no target supplied, has samples 0. This is why the page has to supply
//    one; if three.js ever changes that default, this is where we find out.
// 2. The page's own composer block, cut out of index.html and run, must give both buffers MSAA, and
//    must keep it through a resize.
// --control drops the supplied target, which must fail check 2.
//
// Like the other checks here, this one runs a slice of the page with `new Function` so the thing
// under test is the repository's own code and not a copy of it that can drift.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from './vendor/three.module.js';
import { EffectComposer } from './vendor/EffectComposer.js';

const CONTROL = process.argv.includes('--control');
const page = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? new URL('../index.html', import.meta.url);
const src = readFileSync(page, 'utf8');

// A renderer stub. These three are all EffectComposer asks of it, and a pixel ratio of 2 is the
// page's own cap (setPixelRatio(Math.min(devicePixelRatio, 2))), so the sizes below are retina sizes.
const DPR = 2, CSS_W = 800, CSS_H = 600;
const renderer = {
  getPixelRatio: () => DPR,
  getSize: (v) => v.set(CSS_W, CSS_H),
  getDrawingBufferSize: (v) => v.set(CSS_W * DPR, CSS_H * DPR),
};

// 1. What the default costs.
{
  const bare = new EffectComposer(renderer);
  assert.equal(bare.renderTarget1.samples, 0, 'r170 EffectComposer now gives its default buffer MSAA; this check and the page comment are out of date');
  assert.equal(bare.renderTarget2.samples, 0);
  assert.equal(bare.renderTarget1.texture.type, THREE.HalfFloatType, 'the default buffer is no longer HalfFloat; check the bloom pass still has its headroom');
  console.log('default EffectComposer buffer: samples 0, HalfFloat - so the page must supply its own');
}

// 2. What the page actually does. Cut the post section down to just before the first pass is added:
//    the passes play no part in this and dragging them in would mean vendoring four more modules.
{
  const a = src.indexOf('/* ---------- post ---------- */');
  const b = src.indexOf('composer.addPass', a);
  assert.ok(a > 0 && b > a, 'the post section was not found in the page; keep that section comment');
  let code = src.slice(a, b);
  assert.ok(/new EffectComposer\(/.test(code), 'the composer is not built in the post section any more');
  if (CONTROL) {
    code = code.replace(/const composer = new EffectComposer\([\s\S]*?\);/, 'const composer = new EffectComposer(renderer);');
    assert.ok(/new EffectComposer\(renderer\);/.test(code), 'control: could not strip the supplied buffer');
  }
  const composer = new Function('THREE', 'EffectComposer', 'renderer', `${code}; return composer;`)(THREE, EffectComposer, renderer);

  const s1 = composer.renderTarget1.samples, s2 = composer.renderTarget2.samples;
  assert.ok(s1 >= 4, `the composer's buffer has samples ${s1}: the rings and beam edges get no antialiasing at all`);
  assert.equal(s2, s1, `the two buffers disagree: ${s1} and ${s2}. Passes alternate between them, so the picture would change on every pass`);
  assert.equal(composer.renderTarget1.texture.type, THREE.HalfFloatType, 'the supplied buffer is not HalfFloat; the bloom pass needs the headroom');
  // It must survive the resize the page runs on startup and on every window change.
  composer.setSize(CSS_W, CSS_H);
  assert.equal(composer.renderTarget1.samples, s1, 'setSize dropped the MSAA');
  assert.equal(composer.renderTarget2.samples, s1, 'setSize dropped the MSAA on the second buffer');
  assert.equal(composer.renderTarget1.width, CSS_W * DPR, `buffer is ${composer.renderTarget1.width} wide, expected ${CSS_W * DPR} at pixel ratio ${DPR}`);
  console.log(`page composer ok: ${s1}x MSAA on both buffers, HalfFloat, kept through setSize at ${composer.renderTarget1.width}x${composer.renderTarget1.height}`);
}
