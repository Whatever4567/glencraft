// v1.2.402 Zombies: Singer Station route, arms, ray gun, tap/hold fire, painterly look.
// Static checks (repo convention for many v-tests) + live QA hooks are in
// c.gameplay (startRound/spawnZombie/state) for headless phone-mode runs.
import fs from 'node:fs';
let pass = 0, fail = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); ok ? pass++ : fail++; };
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const shell = read('assets/zombies/zombies-shell.js');
const map = read('assets/zombies/clyde-shopping-centre.js');
const mode = read('assets/zombies/glx-zombies-mode.js');
const ui = read('assets/zombies/glx-zombies-ui.js');
const layout = read('assets/zombies/clyde-layout.js');
const version = JSON.parse(read('version.json'));

check('version 1.2.402', version.version === '1.2.402');
check('Singer spawn upper gallery', map.includes('position:[0,5,20]'));
check('old map off switch', shell.includes('oldZombiesMap'));
check('Singer signage', map.includes('SINGER STATION') && map.includes('ESCALATORS DOWN'));
check('Upper Kilbowie zone', layout.includes('Upper Kilbowie'));
check('arms builder', shell.includes('makeArms') && shell.includes('noZombiesArms'));
check('ray gun def 214', shell.includes('raygun: {id: 214'));
check('ray gun model', shell.includes('makeRayGun'));
check('ray gun pack red', shell.includes('Clyde Ray Gun Mk II'));
check('box can roll ray gun', mode.includes('roll<.32?214'));
check('ray splash', mode.includes('splash=ev.packed?170:95'));
check('tap anywhere fire', shell.includes('tapPointers') && shell.includes('noTapFire'));
check('hold fire in frame loop', shell.includes('i.tapFire'));
check('painterly overlay', shell.includes('glxZombiesArt402') && shell.includes('noZombiesArt'));
check('round 1 count 8', mode.includes('counts=[0,8,11,16,22,28]'));
check('variety stats', mode.includes("look==='mechanic'"));
check('HUD ray gun slot', ui.includes("214: {id:214") && ui.includes('data-slot="2"'));
console.log(pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
