// Known-answer checks for ../index.html: cuts the page's own beamFit, hash1 and flicker out of the file.
// beamFit(0, 2, 1): d = 2, so the cone's half-angle is 30°, tangent circle at height 1.5 with radius √3/2.
// Also checks the tangent point really lies on the sphere and the cone's side is perpendicular to the radius there.
// Run: node checks/holo-check.mjs   Control (must fail): add --control (swaps in a wrong tangent length, t = r).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const cut = (name) => {
  const m = src.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}\\n`));
  assert.ok(m, `${name} not found in the page`);
  return m[0];
};
let code = cut('beamFit') + cut('hash1') + cut('flicker');
if (process.argv.includes('--control')) {
  code = code.replace('const t = Math.sqrt(d * d - r * r);', 'const t = r;');
}
const { beamFit, flicker } = new Function(`${code}; return { beamFit, flicker };`)();

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const b = beamFit(0, 2, 1);
assert.ok(near(b.height, 1.5) && near(b.topRadius, Math.sqrt(3) / 2), `beamFit(0,2,1) = ${JSON.stringify(b)}, expected 1.5, 0.866`);
for (const [apex, c, r] of [[0.17, 2.0, 0.95], [0, 5, 2], [1, 1.5, 0.3]]) {
  const f = beamFit(apex, c, r);
  const px = f.topRadius, py = apex + f.height;            // tangent point
  assert.ok(near(Math.hypot(px, py - c), r, 1e-9), 'tangent point not on the sphere');
  const dot = px * px + (py - apex) * (py - c);             // (P - apex) · (P - centre)
  assert.ok(near(dot, 0, 1e-9), `cone side not tangent, dot ${dot}`);
}

for (let i = 0; i < 2000; i++) assert.equal(flicker(i * 0.0137, 0).level, 1);
let min = 1, max = 0, drops = 0;
const N = 80000;
for (let i = 0; i < N; i++) {
  const f = flicker(i / 8 + 0.01, 1);
  min = Math.min(min, f.level); max = Math.max(max, f.level);
  if (f.glitch > 0) drops++;
}
assert.ok(min >= 0.48 - 1e-9 && max <= 1, `flicker range ${min}..${max}`);
assert.ok(drops / N > 0.002 && drops / N < 0.007, `dropout share ${drops / N}`);
console.log(`beamFit ok: (0,2,1) -> height ${b.height}, radius ${b.topRadius.toFixed(4)}; flicker ok: ${min.toFixed(3)}..${max.toFixed(3)}, dropouts ${(100 * drops / N).toFixed(1)}%`);
