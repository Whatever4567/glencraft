// GLX-BRICK1459: castle stone brick shade match (static checks)
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };
ok(html.includes('GLX-BRICK1459'), 'patch present');
ok(/if \(WIN\.__noBrick1459\) return false;/.test(html), 'flag guards run');
ok(html.includes("28:'stone_bricks'"), 'old stone brick texture mapping kept');
ok(/\['cobblestone', 0\.5\], \['stone', 0\.5\]/.test(html), 'target is castle cobble + stone');
ok(/Math\.max\(0\.88, Math\.min\(1\.12/.test(html), 'contrast change is slight');
ok(html.includes('"v":"v1.2.162"'), 'patch note entry');
process.exit(bad ? 1 : 0);
