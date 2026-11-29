/* ===================== GLX-PART1461 (v1.2.168): pool and cap burst, mist and tree-flake particles.
   The original burst / mistPuff / updateParts / leafBatches stay in the file. This wrapper
   reuses meshes and materials instead of allocating on every break, and applies a live cap
   (smaller on Performance, Fast graphics, and phones). Motion is the same, with a slightly
   smoother fade at the end of a chip's life. Off: window.__noPart1461 = 1 before load. ===================== */
(function part1461(WIN) {
  const U = WIN.__part1461 = {err: null, on: 0, cap: 0, created: 0, hits: 0, miss: 0, live: 0, steal: 0, flakes: 0};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 300); };
  try { if (WIN.__noPart1461) { U.off = 1; return; } } catch (_) {}
  if (typeof THREE === 'undefined' || typeof burst !== 'function' || typeof updateParts !== 'function') { U.err = 'missing parts'; return; }

  const PH = (typeof touchMode !== 'undefined' && touchMode) || (typeof QUALITY !== 'undefined' && QUALITY === 'phone');
  const FAST = (typeof PERF !== 'undefined' && PERF) || (typeof GFX !== 'undefined' && GFX === 'fast');
  const CAP = FAST ? (PH ? 28 : 36) : (PH ? 56 : 96);
  U.cap = CAP;

  const pool = [];
  const meshFlag = '__p1461';
  function acquire(geo, mat) {
    let m = pool.pop();
    if (m) {
      U.hits++;
      m.geometry = geo;
      m.material = mat;
      m.scale.set(1, 1, 1);
      m.rotation.set(0, 0, 0);
      m.visible = true;
      if (m.userData) m.userData[meshFlag] = 1; else m.userData = {p1461: 1};
      return m;
    }
    if (U.created >= CAP) {
      if (typeof parts !== 'undefined' && parts.length) {
        const p = parts.shift();
        if (p && p.m) {
          U.steal++;
          try { if (p.m.parent) p.m.parent.remove(p.m); } catch (_) {}
          m = p.m;
          m.geometry = geo;
          m.material = mat;
          m.scale.set(1, 1, 1);
          m.rotation.set(0, 0, 0);
          m.visible = true;
          return m;
        }
      }
      U.miss++;
      return null;
    }
    m = new U._Mesh(geo, mat);
    U.created++;
    if (m.userData) m.userData[meshFlag] = 1; else m.userData = {p1461: 1};
    return m;
  }
  function release(m) {
    if (!m) return;
    try { if (m.parent) m.parent.remove(m); } catch (_) {}
    m.visible = false;
    m.scale.set(1, 1, 1);
    if (pool.length < CAP) pool.push(m);
  }
  U.acquire = acquire; U.release = release; U.poolN = () => pool.length;

  U._Mesh = THREE.Mesh;
  let hookDepth = 0;
  function hook() {
    if (hookDepth++) return;
    const Orig = U._Mesh;
    function PMesh(geo, mat) {
      const m = acquire(geo, mat);
      if (m) return m;
      return new Orig(geo, mat);
    }
    PMesh.prototype = Orig.prototype;
    PMesh.prototype.constructor = Orig;
    THREE.Mesh = PMesh;
  }
  function unhook() {
    if (--hookDepth > 0) return;
    hookDepth = 0;
    THREE.Mesh = U._Mesh;
  }

  try {
    const bu = burst;
    burst = function (x, y, z, col, n, spread) {
      hook();
      try { return bu.apply(this, arguments); }
      catch (e) { ERR('burst', e); try { return bu.apply(this, arguments); } catch (_) {} }
      finally { unhook(); }
    };
  } catch (e) { ERR('wrapBurst', e); }

  const mistMats = {};
  function mistMat(col) {
    const k = (col == null) ? 0xe8eef0 : col;
    let m = mistMats[k];
    if (!m) {
      m = new THREE.MeshBasicMaterial({color: k, transparent: true, opacity: 0.75, depthWrite: false});
      m.userData = {p1461mat: 1};
      mistMats[k] = m;
    }
    return m;
  }
  U.mistMats = mistMats;
  try {
    if (typeof mistPuff === 'function') {
      const mp = mistPuff;
      const OrigBasic = THREE.MeshBasicMaterial;
      mistPuff = function (x, y, z, col, count) {
        hook();
        THREE.MeshBasicMaterial = function (opts) {
          const c = opts && opts.color != null ? opts.color : 0xe8eef0;
          return mistMat(c);
        };
        THREE.MeshBasicMaterial.prototype = OrigBasic.prototype;
        try { return mp.apply(this, arguments); }
        catch (e) { ERR('mist', e); try { return mp.apply(this, arguments); } catch (_) {} }
        finally { THREE.MeshBasicMaterial = OrigBasic; unhook(); }
      };
    }
  } catch (e) { ERR('wrapMist', e); }

  try {
    const up = updateParts;
    updateParts = function (dt) {
      if (typeof parts === 'undefined') return up.apply(this, arguments);
      const arr = parts, n = arr.length;
      U.live = n;
      if (!n) return;
      dt = +dt || 0;
      for (let i = n - 1; i >= 0; i--) {
        const p = arr[i], m = p.m; if (!m) { arr.splice(i, 1); continue; }
        const pos = m.position;
        p.life -= dt;
        if (p.grav) p.vy -= 14 * dt; else { p.vx *= 0.97; p.vz *= 0.97; }
        pos.x += p.vx * dt; pos.y += p.vy * dt; pos.z += p.vz * dt;
        if (p.grav && typeof solid === 'function') {
          const bx = Math.floor(pos.x), by = Math.floor(pos.y), bz = Math.floor(pos.z);
          try { if (solid(bx, by, bz)) { pos.y = by + 1.05; p.vy = 0; p.vx *= 0.4; p.vz *= 0.4; } } catch (_) {}
        }
        if (p.mist) {
          const k = p.max ? (1 - p.life / p.max) : 1;
          const s = 1 + k * 2.8;
          m.scale.setScalar(s);
          const mat = m.material;
          if (mat && mat.opacity != null) mat.opacity = 0.75 * (1 - k);
        } else if (p.life < 0.25) {
          const t = p.life > 0 ? p.life / 0.25 : 0;
          const e = t * t * (3 - 2 * t);
          m.scale.setScalar(e > 0.01 ? e : 0.01);
        }
        if (p.life <= 0) {
          release(m);
          arr.splice(i, 1);
        }
      }
    };
  } catch (e) { ERR('wrapUp', e); }

  /* Tree-chop flakes: reuse meshes when leafFlakeGeo is used, and do not dispose pooled materials. */
  try {
    if (typeof updateFalling === 'function' && typeof leafBatches !== 'undefined') {
      const uf = updateFalling;
      const matPool = [];
      const origDispose = THREE.Material && THREE.Material.prototype.dispose;
      updateFalling = function (dt) {
        hook();
        let unpatchDispose = null;
        try {
          if (origDispose) {
            THREE.Material.prototype.dispose = function () {
              if (this && this.userData && this.userData.p1461mat) {
                if (matPool.length < CAP) matPool.push(this);
                return;
              }
              return origDispose.apply(this, arguments);
            };
            unpatchDispose = 1;
          }
          return uf.apply(this, arguments);
        } catch (e) { ERR('fall', e); try { return uf.apply(this, arguments); } catch (_) {} }
        finally {
          if (unpatchDispose && origDispose) THREE.Material.prototype.dispose = origDispose;
          unhook();
        }
      };
      U.matPool = matPool;
    }
  } catch (e) { ERR('wrapFall', e); }

  try {
    if (typeof partGeo !== 'undefined' && typeof U._Mesh === 'function') {
      const mat0 = (typeof partMat === 'function') ? partMat(0x777777) : new THREE.MeshLambertMaterial({color: 0x777777});
      for (let i = U.created; i < CAP; i++) {
        const m = new U._Mesh(partGeo, mat0);
        m.visible = false;
        m.userData = {p1461: 1};
        pool.push(m);
        U.created++;
      }
    }
  } catch (e) { ERR('warm', e); }

  U.on = 1;
})(typeof window !== 'undefined' ? window : this);
