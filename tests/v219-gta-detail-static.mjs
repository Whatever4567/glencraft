// t219 static: GlenTheftAuto Clydebank detail pass is present in the GTA module and inlined script.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tools = fs.readFileSync(path.join(ROOT, 'tools/glx-gta1524.js'), 'utf8');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const start = html.indexOf('<script id="glx-gta1524">');
const end = html.indexOf('</script>', start);
const inline = start >= 0 && end > start ? html.slice(start, end) : '';

let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

ok(tools.includes('function makeFacadeTex') && tools.includes('function makeShopTex'), 'facade and shop atlases');
ok(tools.includes('function dressRegion') && tools.includes('emitKerbRuns'), 'kerbs / pavement dresser');
ok(tools.includes('nParked') && tools.includes('treeCanopy') && tools.includes('lampHead'), 'instanced furniture, trees, cars');
ok(tools.includes('buildTitanCrane') && tools.includes('55.8964'), 'Titan Crane landmark');
ok(tools.includes('applyGtaFog') && tools.includes('hookLateFog') && tools.includes('720') && tools.includes('2800'), 'lighter long fog hooks');
ok(tools.includes('__noGtaDetail') && tools.includes('nogtadetail'), 'detail off flag');
ok(tools.includes('userData.shared'), 'shared geometries marked so tile refresh does not dispose them');
ok(!/world\/clydebank/.test(tools) || tools.includes('gta-clyde-glasgow.bin'), 'reuses the OSM GTA bake');
ok(inline.includes('function dressRegion') && inline.includes('applyGtaFog'), 'detail pass is inlined in index.html');
ok(!html.includes('TODO-GTA-DETAIL'), 'no leftover markers');
ok(tools.includes('function meshRoadRibbons') && tools.includes('function smoothRoadPoly'), 'smooth road ribbons from OSM-bake centerlines');
ok(tools.includes('function makeAsphaltTex') && tools.includes('[122, 124, 130]'), 'mid-grey asphalt texture');
ok(tools.includes("buildGeomBoxes(pack.boxes, { u: 12, v: 12 })"), 'facade window UVs stay square on wide walls');

console.log(bad ? ('FAIL ' + bad + '/' + n) : ('ok ' + n + '/' + n + ' v219-gta-detail-static'));
process.exit(bad ? 1 : 0);
