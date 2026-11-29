const fs=require("fs");const M=require("/workspace/qa/t1467/audit/mobs.json");
const NAME={nm08:'Timmer Tiki',nm20:'Mist Moaner',nm29:"Greetin' Bairn",nm25:'Puddock Gob',nm18:'Sludge Sooker',nmdrop:'Droplet (Sludge Sooker minion)',nm24:'Skull Seer',nm05:'Merry Mischanter',nm31:'Moonlit Selkie',nm02:'Dreich Gnawer',nm34:'Drookit Kelpie',nm03:'Govan Gearheid',nm33:'Deep Beastie',nm15:'Crag Gruff',nm30:'Crackle Conger',nm06:'Cowl Creepie',nm28:'Comet Collie',nm17:'Anvil Heid',nm32:'Wraith Jeelie',nm19:'Thistle Phantom',puffer:'Puffer',guardian:'Guardian',spider:'Spider (old cave spider)',nspider:'Night spider',giant:'Giant spider',nmwizard:'Wizard',nmunicorn:'Unicorn'};
const A=['nm08','nm20','nm29','nm25','nm18','nmdrop','spider'];
const B=Object.keys(NAME).filter(k=>!A.includes(k));
const why={nm08:'DEF.nm08.off = 1 (v1.0.72): never spawns; C260 removes any found in old worlds; not in egg list as a separate entry? (still has EGG_NM08 if allocated)',nm20:'egg-only (C143 DIS) AND hidden from the spawn-egg list (C144 HIDE) -> cannot appear in normal play',nm29:'egg-only AND hidden from the egg list',nm25:'egg-only AND hidden from the egg list; C238 force-removes it',nm18:'egg-only AND hidden from the egg list; C238 force-removes it',nmdrop:'minion of nm18; hidden from egg list; C238 force-removes it',spider:'old cave spider: egg hidden (OLD_SPIDER = IT.EGG_SPIDER, egg remapped to the night spider); natural spawning disabled (DIS)'};
let md=`# Disabled mobs in Glencraft — code map (report only, nothing edited)

Source: main \`882141c\` (v1.2.165), \`index.html\` (37,645,144 bytes). Line numbers are lines of that file. Bytes are source bytes of that piece.
Almost all mob code is inside the big main script block (block #234, lines 13770-~105000, 31.5 MB). Found by an acorn parse (\`/workspace/qa/t1467/tools/mobs.cjs\`, raw data \`/workspace/qa/t1467/audit/mobs.json\`).

## How mobs get switched off (the switches)
- **Night-mob roster**: \`const NMD = [...]\` line 36150 (GLX "v1.0.5 NIGHT MOBS", \`window.__c123\`). Each row \`['NN', 'Name', {...}]\` becomes \`DEF['nmNN']\`. Models are \`MODELS.nmNN = K => {...}\` in the same block.
- **Turned off completely**: \`DEF.nm08.off = 1\` line 36190 (Timmer Tiki, v1.0.72).
- **Egg-only (no natural spawning)**: \`const DIS = new Set([...])\` line 38666, GLX-C143 (\`window.__c143.DIS\`). 24 kinds.
- **Hidden from the spawn-egg list**: \`const HIDE = new Set(['nm20','nm29','nm25','nm18','nmdrop'])\` line 38766, GLX-C144. The old spider egg is also hidden (\`OLD_SPIDER = IT.EGG_SPIDER\`).
- **Spawn eggs**: item ids are NOT fixed numbers. GLX-C45 (line ~ \`const MOBS = [...]\`) gives the farm mobs ids 301+; GLX-C49 gives the bee egg 318; GLX-C130 allocates one egg per mob "from 700 up" at startup (\`IT['EGG_' + key.toUpperCase()]\`, e.g. \`IT.EGG_NM24\`); GLX-C144 folds them all into ONE "Spawn egg" item (\`IT.EGG_ANY\`, first free id from 790) with a list split into Enabled / Disabled. So deleting a mob = remove its roster row + model + its egg key; saves holding an old per-mob egg are converted to EGG_ANY by C144 \`convert()\` every second.
- **Force removal of leftovers**: GLX-C238 (line 44239) removes nm25/nm18/nmdrop found in a world; GLX-C260 (line 45947) removes nm08.

## Tier A — can never appear in normal play (safe candidates)
`;
const row=k=>{const L=M[k]||[];let tot=0;const lines=L.map(r=>{tot+=r.bytes;return `| L${r.line}${r.line2!==r.line?'-'+r.line2:''} | ${r.bytes} | ${r.what.replace(/\|/g,'/')} | ${r.tag} | \`${r.txt.slice(0,80).replace(/\|/g,'/').replace(/`/g,"'")}\` |`});
 return `\n### ${k} — ${NAME[k]}\n${why[k]?'Why off: '+why[k]+'\n':''}\n| lines | bytes | what | block tag | starts with |\n|---|---:|---|---|---|\n${lines.join('\n')}\n\nSites: ${L.length}. Bytes of the listed pieces: ${tot} (statements that list several mobs, e.g. the DIS/HIDE sets, are shared; edit them, do not delete them).\n`;};
for(const k of A) md+=row(k);
md+=`\n## Tier B — "Disabled" in the spawn-egg list (egg-only: no natural spawning, but a player CAN still hatch them from the Spawn egg)
Deleting these removes something players can still pick from the egg list. Ask Frankie before deleting Tier B.
Note: \`spider\`, \`giant\`, \`guardian\` and \`puffer\` are also ordinary words in the code, so their lists include some generic hits; check each line.
`;
for(const k of B) md+=row(k);
md+=`
## Also held off (not a mob roster entry)
- **Giant pop star** (GLX-V1251, \`window.__v1251 = {\` line 76742; \`function tickPopstar\` line 77059; GLX-POP1261 \`function pop1261()\` line 79677). Since GLX-SING1316 (line 98628) she never spawns or roams (spawn/teleport refused). **Do not delete her model/rig/song**: the Singer item clones the same hidden master rig and plays her song.
- **Dinosaurs**: already deleted in v1.1.80 (patch notes) — nothing left to remove.

## Not dead — keep
- The shared night-mob machinery (\`spawnKind\`, the AI step functions, \`removeMob\`, C143 homes, C144 egg list) is used by the enabled mobs.
- Every flag/switch statement above is shared by many mobs: remove only the deleted keys from it.
`;
fs.writeFileSync("/workspace/qa/speed1467/disabled-mobs.md",md);console.log(md.length);
