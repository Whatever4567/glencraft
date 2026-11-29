(async () => {
  const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  try { out.guns = []; for (const id of Object.keys(typeof GUN !== 'undefined' ? GUN : {})) { inv[id] = Math.max(1, inv[id] || 0); selId = +id; await wait(1500); try { fireGun(+id); out.guns.push(+id); } catch (e) { out.guns.push(id + ':' + e.message); } await wait(800); } } catch (e) { out.gunErr = String(e); }
  try { selId = 0; const x = P.x, z = P.z; P.y = SEA - 28; P.vy = 0; await wait(9000); out.cave = window.__cv1417 && __cv1417.state ? __cv1417.state() : null; P.y = SEA + 40; await wait(3000); } catch (e) { out.caveErr = String(e); }
  try { const d1 = serialize(); const j1 = JSON.stringify(d1); applySave(JSON.parse(j1)); const d2 = serialize(); delete d1.updated; delete d2.updated;
    out.rt = {worldEq: d1.world === d2.world, invEq: JSON.stringify(d1.inv) === JSON.stringify(d2.inv), keys: Object.keys(d1).filter(k => JSON.stringify(d1[k]) !== JSON.stringify(d2[k])).slice(0, 20), bytes: j1.length}; } catch (e) { out.rtErr = String(e).slice(0, 200); }
  try { const d = serialize(); const old = {v: 1, H: d.H, W: d.W, world: d.world, inv: {1: 3}, P: d.P}; showScreen && 0; enterWorld(old); await wait(20000); out.oldSave = {started, ver: GAME_VERSION, W, inv1: inv[1]}; } catch (e) { out.oldErr = String(e).slice(0, 200); }
  return out;
})()
