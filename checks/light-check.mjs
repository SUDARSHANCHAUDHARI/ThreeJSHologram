// Light check for ../index.html (three.js r170 from ./vendor/).
// 1. The page is lit by the vintage_measuring_lab HDR, not RoomEnvironment or fog, and every texture it loads exists.
// 2. The HDR text decodes with three.js's own RGBELoader to a 2:1 image, and the page's WINDOW constant (the
//    shadow light) points at the HDR's brightest 0.05% of pixels, within 0.5°.
// Run: node checks/light-check.mjs   Control (must fail): add --control (reads the photo upside down).
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as THREE from './vendor/three.module.js';
import { RGBELoader } from './vendor/RGBELoader.js';

const page = fileURLToPath(new URL('../index.html', import.meta.url));
const CONTROL = process.argv.includes('--control');
const html = readFileSync(page, 'utf8');
const dir = dirname(page);

// 1. light and files
assert.ok(!/RoomEnvironment|scene\.fog/.test(html), 'RoomEnvironment or fog is still in the page');
assert.ok(html.includes('three@0.170.0') && !/three@0\.1[0-6]\d\./.test(html), 'not pinned to three r170');
const files = ['textures/vintage_measuring_lab_1k.hdr.b64.txt', 'textures/earth_specular_2048.jpg',
  ...['diffuse', 'bump', 'roughness'].map((n) => `textures/hardwood2_${n}.jpg`)];
assert.ok(html.includes(files[0]) && html.includes(files[1]) && html.includes('textures/hardwood2_${name}.jpg'), 'page does not load the expected textures');
for (const f of files) assert.ok(existsSync(join(dir, f)), `${f} is missing next to the page`);
console.log('lit by vintage_measuring_lab HDR, r170, no RoomEnvironment, no fog, 5 texture files present: ok');

// 2. decode and window light
const win = new THREE.Vector3(...html.match(/WINDOW = new THREE\.Vector3\(([^)]+)\)/)[1].split(',').map(Number)).normalize();
const bytes = Buffer.from(readFileSync(join(dir, files[0]), 'utf8'), 'base64');
const tex = new RGBELoader().setDataType(THREE.FloatType).parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const { width: W, height: H, data } = tex;
assert.ok(W === 2 * H && data.length === W * H * 4, `unexpected HDR size ${W}x${H}`);
const lum = new Float32Array(W * H);
for (let i = 0; i < W * H; i++) lum[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
const cut = Float32Array.from(lum).sort()[Math.floor(W * H * 0.9995)];
const s = new THREE.Vector3();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (lum[y * W + x] < cut) continue;
  // RGBELoader rows run top to bottom; three's equirect: u = atan2(z, x) / 2π + 0.5, v = asin(y) / π + 0.5.
  const phi = ((x + 0.5) / W - 0.5) * 2 * Math.PI;
  const lat = (CONTROL ? (y + 0.5) / H - 0.5 : 0.5 - (y + 0.5) / H) * Math.PI;
  s.x += Math.cos(lat) * Math.cos(phi); s.y += Math.sin(lat); s.z += Math.cos(lat) * Math.sin(phi);
}
s.normalize();
const off = THREE.MathUtils.radToDeg(Math.acos(Math.min(1, s.dot(win))));
assert.ok(off < 0.5, `WINDOW is ${off.toFixed(2)}° off the HDR's brightest window`);
console.log(`HDR decodes to ${W}x${H}; WINDOW is ${off.toFixed(3)}° from the brightest 0.05%, ${THREE.MathUtils.radToDeg(Math.asin(win.y)).toFixed(1)}° up: ok`);
