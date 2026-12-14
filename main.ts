import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const name = readdirSync('/input')[0];
const buf = readFileSync('/input/' + name);
// Open-addressing hash table over word bytes: no string is allocated per
// token, only the <=10 winners are decoded at the end.
let cap = 1 << 15, mask = cap - 1, used = 0;
let slots = new Int32Array(cap);          // entry index + 1, 0 = empty
let starts = new Int32Array(1 << 15);
let lens = new Int32Array(1 << 15);
let hashes = new Int32Array(1 << 15);
let counts = new Uint32Array(1 << 15);
function growEntries() {
  const n = starts.length * 2;
  const s = new Int32Array(n); s.set(starts); starts = s;
  const l = new Int32Array(n); l.set(lens); lens = l;
  const h = new Int32Array(n); h.set(hashes); hashes = h;
  const c = new Uint32Array(n); c.set(counts); counts = c;
}
function growTable() {
  cap *= 2; mask = cap - 1;
  const ns = new Int32Array(cap);
  for (let e = 0; e < used; e++) {
    let i = (hashes[e] ^ (hashes[e] >>> 16)) & mask;
    while (ns[i]) i = (i + 1) & mask;
    ns[i] = e + 1;
  }
  slots = ns;
}
const N = buf.length;
let i = 0;
while (i < N) {
  let c = buf[i];
  if (c < 97 || c > 122) { i++; continue; }
  const start = i;
  let h = 2166136261;
  while (i < N && (c = buf[i]) >= 97 && c <= 122) {
    h = Math.imul(h ^ c, 16777619);
    i++;
  }
  const len = i - start;
  let slot = (h ^ (h >>> 16)) & mask;
  for (;;) {
    const e = slots[slot] - 1;
    if (e < 0) {
      if (used === starts.length) growEntries();
      starts[used] = start; lens[used] = len; hashes[used] = h; counts[used] = 1;
      slots[slot] = ++used;
      if (used * 2 > cap) growTable();
      break;
    }
    if (hashes[e] === h && lens[e] === len) {
      // verify bytes: equal hash+length is not proof of the same word
      const s = starts[e];
      let k = 0;
      while (k < len && buf[s + k] === buf[start + k]) k++;
      if (k === len) { counts[e]++; break; }
    }
    slot = (slot + 1) & mask;
  }
}
// top 10 by count desc, then word asc (byte order)
function wordCmp(a, b) {
  const la = lens[a], lb = lens[b], m = la < lb ? la : lb;
  const sa = starts[a], sb = starts[b];
  for (let k = 0; k < m; k++) {
    const d = buf[sa + k] - buf[sb + k];
    if (d) return d;
  }
  return la - lb;
}
const top = [];
for (let e = 0; e < used; e++) {
  if (top.length === 10) {
    const last = top[9];
    if (counts[e] < counts[last]) continue;
    if (counts[e] === counts[last] && wordCmp(e, last) > 0) continue;
  }
  let j = top.length < 10 ? top.length : 9;
  while (j > 0) {
    const o = top[j - 1];
    if (counts[e] > counts[o] || (counts[e] === counts[o] && wordCmp(e, o) < 0)) j--;
    else break;
  }
  top.splice(j, 0, e);
  if (top.length > 10) top.length = 10;
}
let out = '';
for (const e of top)
  out += buf.toString('ascii', starts[e], starts[e] + lens[e]) + ' ' + counts[e] + '\n';
writeFileSync('/output/' + name.slice(0, -3) + '.out', out);
