// v1.2.262 static test: storm-dome arch fix only (GLX-RAIN1501 dome), off with window.__noRainFix1501
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
const src = fs.readFileSync(path.join(root, 'tools/rain-v6-source/rain1500.js'), 'utf8').replace(/\s+$/, '');
let n = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++n) + ' ' + l); };
ok(html.includes(src), 'game.html carries tools/rain-v6-source/rain1500.js');
ok(src.includes('let FIX = !WIN.__noRainFix1501;') && src.includes("localStorage.getItem('glen_rainfix1501') === 'off'"), 'kill switch __noRainFix1501 + localStorage glen_rainfix1501');
ok(src.includes('function fixDome(dt)') && src.includes("scene.getObjectByName('rain1490-storm-dome')"), 'fixDome targets the v5 storm dome');
ok(src.includes('m.depthTest = true; m.depthFunc = THREE.LessEqualDepth;') && src.includes('gl_Position.z = gl_Position.w * 0.99995; }'), 'dome moved to the far plane with depth test on');
ok(src.indexOf('fixDome(fdt);') > src.indexOf('function fixDome(dt)'), 'fixDome is called from the render wrapper');
ok(!src.includes('function fixFine') || (src.includes('WIN.__noRainFine1501') && src.includes('WIN.__noRainPoolB1501')), 'fine-streak / poolb changes (if present) sit behind their own flags');
ok(html.includes("depthWrite: false, depthTest: false, fog: false, transparent: true,") && html.includes("stormDome.name = 'rain1490-storm-dome';"), 'old v5 dome code kept (not deleted)');
ok(src.includes("WIN.__weatherState = WS") && src.includes("'glencraft-lightning'"), 'audio hooks intact');
console.log('v1501 arch static: ' + n + ' passed');
