/* glx-wasm-worker-engine worker: runs chunk_mesher.wasm off the main thread. */
'use strict';
let wasm = null, ready = null;
let deferredWork = null;

function sendResult(out) {
  const transfers = [];
  if (out.merged) for (const k in out.merged) transfers.push(out.merged[k].buffer);
  for (const e of out.left) transfers.push(e.pos.buffer, e.nor.buffer, e.uv.buffer, e.ind.buffer);
  if (out.input) transfers.push(out.input.vox.buffer);
  if (out.input && out.input.yb) transfers.push(out.input.yb.buffer);
  try { self.postMessage(out, transfers); }
  catch (e) { self.postMessage({ type: 'done', id: out.id, key: out.key, err: 'post ' + String(e) }); }
}

function packDeferred(p) {
  const held = deferredWork;
  deferredWork = null;
  if (!held || held.out.id !== p.id) return;
  const out = held.out;
  const t0 = performance.now();
  try {
    if (p.ta) {
      const layers = new Map(p.layers);
      let nf = 0;
      for (const e of out.left) if (layers.get(e.t)) nf += e.nf;
      if (nf) {
        const M = { pos: new Float32Array(nf * 12), nor: new Int8Array(nf * 12), uv: new Uint8Array(nf * 8), lay: new Uint8Array(nf * 4),
          ind: nf * 4 > 65535 ? new Uint32Array(nf * 6) : new Uint16Array(nf * 6) };
        let f = 0;
        for (const e of out.left) {
          const L = layers.get(e.t);
          if (!L) continue;
          M.pos.set(e.pos, f * 12);
          M.nor.set(e.nor, f * 12);
          M.uv.set(e.uv, f * 8);
          let ff = f;
          for (let d = 0; d < 6; d++) {
            const end = (ff + e.dc[d]) * 4;
            M.lay.fill(L[d], ff * 4, end);
            ff += e.dc[d];
          }
          const base = f * 4;
          for (let i = 0; i < e.ind.length; i++) M.ind[f * 6 + i] = e.ind[i] + base;
          f += e.nf;
        }
        out.merged = M;
        out.mergedNf = nf;
        out.left = out.left.filter(e => !layers.get(e.t));
      }
    }
    out.ta = !!p.ta;
    out.layerMap = p.layers;
    out.ms += performance.now() - t0;
    sendResult(out);
  } catch (e) {
    self.postMessage({ type: 'done', id: out.id, key: out.key, err: String(e && e.stack || e) });
  }
}
function inst(bytes) {
  return WebAssembly.instantiate(bytes, {}).then(r => { wasm = r.instance.exports; });
}
self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.type === 'init') {
    try {
      if (m.bytes) ready = inst(m.bytes);
      else ready = fetch(m.url).then(r => { if (!r.ok) throw new Error('wasm ' + r.status); return r.arrayBuffer(); }).then(inst);
      await ready;
      self.postMessage({ type: 'ready' });
    } catch (e) { self.postMessage({ type: 'fail', err: String(e) }); }
    return;
  }
  if (m.type === 'pack') { packDeferred(m); return; }
  if (m.type !== 'job') return;
  try {
    await ready;
    const mem = () => wasm.memory.buffer;
    const put = (off, arr) => { new Uint8Array(mem()).set(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), off); };
    let off = 1024;
    const hdr = new Int32Array(32);
    const place = (arr) => { if (!arr) return 0; off = (off + 15) & ~15; const p = off; put(p, arr); off += arr.byteLength; return p; };
    // grow if needed
    const need = 1024 + m.vox.byteLength + 65536 + (m.yb ? m.yb.byteLength : 0) + (m.xn ? m.xn.byteLength : 0) + (m.cs ? m.cs.byteLength * 2 : 0);
    if (need > mem().byteLength) wasm.memory.grow(Math.ceil((need - mem().byteLength) / 65536));
    const pVox = place(m.vox), pST = place(m.st), pPL = place(m.plant), pEN = place(m.ent), pLF = place(m.leafy), pLG = place(m.loggy), pLAY = place(m.lay), pYB = place(m.yb), pXN = place(m.xn), pCS = place(m.cs), pCB = place(m.cb), pFQ = place(m.fq);
    hdr[0] = m.cx; hdr[1] = m.cz; hdr[2] = m.W; hdr[3] = m.H; hdr[4] = m.D; hdr[5] = m.CH;
    hdr[6] = pVox; hdr[7] = m.bx0; hdr[8] = m.bz0; hdr[9] = m.bw; hdr[10] = m.bd;
    hdr[11] = pST; hdr[12] = pPL; hdr[13] = pEN; hdr[14] = pLF; hdr[15] = pLG;
    hdr[16] = m.flags; hdr[17] = pLAY; hdr[18] = pYB; hdr[19] = pXN;
    hdr[20] = pCS; hdr[21] = pCB; hdr[22] = m.cX0; hdr[23] = m.cZ0; hdr[24] = m.cRS;
    hdr[27] = m.furnace; hdr[28] = m.bed; hdr[29] = m.water; hdr[30] = m.lava; hdr[31] = pFQ;
    new Int32Array(mem()).set(hdr, 0);
    off = (off + 15) & ~15;
    wasm.heap_set(off);
    const t0 = performance.now();
    const res = wasm.mesh(0);
    const ms = performance.now() - t0;
    const buf = mem();
    const H32 = new Int32Array(buf);
    const rd = (p) => H32[p >> 2];
    const mergedNf = rd(res);
    const out = { type: 'done', id: m.id, key: m.key, ms, mergedNf, cavN: rd(res + 36), cav: rd(res + 40), merged: null, left: [], lists: {} };
    const copy = (C, p, n) => { if (!(n >= 0) || p < 0 || p + n * C.BYTES_PER_ELEMENT > buf.byteLength) throw new Error('mesh range ' + p + '+' + n); const a = new C(n); a.set(new C(buf, p, n)); return a; };
    const transfers = [];
    if (mergedNf) {
      const nf = mergedNf, u16 = rd(res + 24);
      out.merged = {
        pos: copy(Float32Array, rd(res + 4), nf * 12),
        nor: copy(Int8Array, rd(res + 8), nf * 12),
        uv: copy(Uint8Array, rd(res + 12), nf * 8),
        lay: copy(Uint8Array, rd(res + 16), nf * 4),
        ind: u16 ? copy(Uint16Array, rd(res + 20), nf * 6) : copy(Uint32Array, rd(res + 20), nf * 6)
      };
      for (const k in out.merged) transfers.push(out.merged[k].buffer);
    }
    // Descriptors are NOT packed: the mesher allocates each 64-byte leftover descriptor and then
    // that type's pos/nor/uv/ind arrays right after it, so step to the next descriptor past its arrays.
    const al16 = (n) => (n + 15) & ~15;
    const ls = rd(res + 28), nt = rd(ls);
    let dp = ls + 16;
    for (let i = 0; i < nt; i++) {
      const t = rd(dp), nf = rd(dp + 4);
      const e = { t, nf, pos: copy(Float32Array, rd(dp + 8), nf * 12), nor: copy(Float32Array, rd(dp + 12), nf * 12), uv: copy(Float32Array, rd(dp + 16), nf * 8), ind: copy(Uint32Array, rd(dp + 20), nf * 6), dc: [] };
      for (let d = 0; d < 6; d++) e.dc.push(rd(dp + 24 + d * 4));
      transfers.push(e.pos.buffer, e.nor.buffer, e.uv.buffer, e.ind.buffer);
      out.left.push(e);
      dp = al16(rd(dp + 20) + nf * 24);
    }
    const lp = rd(res + 32), nl = rd(lp);
    // Same here: each 16-byte list descriptor is followed by its n*3 uint16 positions.
    // lp: 16-byte count slot, then the 1024-entry (4096-byte) per-type count table, then the descriptors.
    let ldp = lp + 16 + 4096;
    for (let i = 0; i < nl; i++) {
      const t = rd(ldp), n = rd(ldp + 4), p = rd(ldp + 8);
      const dv = new DataView(buf), arr = new Array(n * 3);
      for (let k = 0; k < n * 3; k++) arr[k] = dv.getUint16(p + k * 2, true);
      out.lists[t] = arr;
      ldp = al16(p + n * 6);
    }
    if (m.returnInput) out.input = { vox: m.vox, yb: m.yb };
    if (m.deferred) {
      deferredWork = { out: out };
      self.postMessage({ type: 'needLayers', id: out.id, key: out.key, types: out.left.map(e => e.t) });
      return;
    }
    sendResult(out);
  } catch (e) {
    self.postMessage({ type: 'done', id: m.id, key: m.key, err: String(e && e.stack || e) });
  }
};
