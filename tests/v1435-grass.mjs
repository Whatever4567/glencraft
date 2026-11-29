import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
let n = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++n) + ' ' + l); };
ok(html.includes("const GAME_VERSION = '" + ver.v + "';"), 'GAME_VERSION matches version.json');
ok(html.includes('GLX-GRASS1435') && html.includes('WIN.__noGrass1435'), '3D grass is inlined with an off switch (__noGrass1435)');
ok(html.includes('(function tufts()') && html.includes('window.__c81tuft = im'), 'old C81 cross-quad tufts are still in the file');
ok(html.includes('__c81tuft.layers.set(30)') && html.includes('__c81tuft.layers.set(0)'), 'old tufts are hidden while on and restored when off');
ok(html.includes('texImg.grass_side') && html.includes('TONES = V2 ? [pick('), 'blade colours come from the grass block side turf');
ok(html.includes('uCam') && html.includes("'float dC = distance(o.xz, uCam.xz);',"), 'distance fade uses its own camera uniform (Basic material gets no cameraPosition)');
ok(/gust/.test(html) && html.includes('uWind') && html.includes('push'), 'vertex-shader wind and foot push');
ok(html.includes('g1435t') && html.includes('uG1435'), 'old tall-grass quads are hidden only inside the 3D ring');
ok(html.includes('SET.noFoliage') && html.includes('ck < 0.85 && !nofol'), 'respects Disable foliage and hides in caves');
const notesOf = v => html.match(new RegExp('"v":"v' + v.replace(/\./g, '\\.') + '","d":"[^"]+","notes":(\\[[^\\]]+\\])'));
const m = notesOf(ver.v);   // the current version's entry
const g = notesOf('1.2.156');   // the release that turned the 3D grass off by default
ok(g && /off by default/i.test(g[1]), 'patch notes for 1.2.156 say the 3D grass is off by default');
ok(html.includes('if (WIN.__noGrass1435 === undefined) WIN.__noGrass1435 = 1;'), 'the 1.2.156 default-off line is kept (it now only applies with __noGrassV2)');
ok(m && !/\b(food|hungry|eat|eaten|meal|dinner|lunch|breakfast|haggis|tatties|neeps)\b/i.test(m[1]), 'no food words in the notes');
ok(html.includes('if (WIN.__noGrass1435 === undefined && !WIN.__noGrassV2) WIN.__noGrass1435 = 0;'), 'cheap V2 grass is on by default again (measured no slower on the phone tier)');
ok(html.includes('const V2 = !WIN.__noGrassV2;') && html.includes('RN: 8, RF: 0, BN: 10'), 'V2 low-end phone tier: radius 8, 10 blades, no outer ring');
ok(html.includes('flowerGeo') && html.includes('seed head') && html.includes('vTr'), 'wildflowers, seed heads and back-lit translucency are in');
console.log('PASS ' + n + '/' + n);
