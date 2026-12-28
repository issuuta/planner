// 이 기기에 두는 사본. 구글에 있는 일정과 할 일을 그대로 한 건씩 담고, 고친 것은 연결되면 보낸다.
//   한 건: { key, src: cal(앱 캘린더) | main(다른 캘린더, 허용했을 때만 고침) | task(할 일) | set(설정), gid(구글 번호),
//           f: 지금 내용, b: 구글에 있는 것으로 아는 내용(없으면 아직 안 보냄), gone: 지움, etag ... }
import { mergeRecord } from './syntax.js';
import { LITE } from './brand.js';
const DB = LITE ? 'planner-share' : 'planner', LS = LITE ? 'planner-share-fallback' : 'planner-fallback'; // 같은 브라우저에서 둘을 함께 써도 사본이 섞이지 않는다
export const recs = new Map();
export const meta = {};
let db = null, saving = new Set(), timer = 0, version = 0;
const listeners = new Set();
export const onChange = fn => listeners.add(fn);
export const emit = why => { version++; listeners.forEach(fn => fn(why)); };
export const rev = () => version;
// 구글 캘린더 일정 번호로도 쓰므로 0-9, a-v만 쓴다
let lastId = 0;
export const uid = () => (lastId = Math.max(Date.now(), lastId + 1)).toString(32) + [...crypto.getRandomValues(new Uint8Array(12))].map(n => (n % 32).toString(32)).join('');
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export async function open() {
  try {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('recs'); r.result.createObjectStore('meta'); };
    db = await req(r);
    const t = db.transaction(['recs', 'meta']), a = t.objectStore('recs'), m = t.objectStore('meta');
    const [v, mk, mv] = await Promise.all([req(a.getAll()), req(m.getAllKeys()), req(m.getAll())]);
    v.forEach(x => recs.set(x.key, x)); mk.forEach((k, i) => { meta[k] = mv[i]; });
  } catch (_) {
    db = null;
    try { const o = JSON.parse(localStorage.getItem(LS) || '{}'); (o.recs || []).forEach(x => recs.set(x.key, x)); Object.assign(meta, o.meta); } catch (_) { /* 저장 공간을 못 쓰면 화면에서만 쓴다 */ }
  }
  try { navigator.storage?.persist?.(); } catch (_) {}
}
export let saveFailed = false;
export async function flush() {
  clearTimeout(timer); timer = 0;
  if (!saving.size) return;
  const keys = [...saving]; saving = new Set();
  try {
    if (db) {
      const t = db.transaction(['recs', 'meta'], 'readwrite'), a = t.objectStore('recs'), m = t.objectStore('meta');
      for (const k of keys) if (k === '#') { m.clear(); for (const x in meta) m.put(meta[x], x); } else if (recs.has(k)) a.put(recs.get(k), k); else a.delete(k);
      await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
    } else localStorage.setItem(LS, JSON.stringify({ recs: [...recs.values()], meta }));
    if (saveFailed) { saveFailed = false; emit('save'); }
  } catch (_) { keys.forEach(k => saving.add(k)); if (!saveFailed) { saveFailed = true; emit('save'); } }
}
export function later(key) { saving.add(key); if (!timer) timer = setTimeout(flush, 250); }
export const saveMeta = () => later('#');

const same = (a, b) => { for (const k in { ...a, ...b }) if ((a[k] ?? '') !== (b[k] ?? '')) return false; return true; };
export const dirty = r => r.src === 'main' ? r.revive ? !r.gone : !!r.gone || !!r.b && !same(r.f, r.b) : r.gone ? !!r.b : !r.b || !same(r.f, r.b);
export const dead = new Map(); // 다른 캘린더에서 지운 일정. 되돌리면 새로 만들지 않고 구글에 있던 그 일정을 되살린다
export const waiting = () => [...recs.values()].filter(dirty).length;
export const live = () => [...recs.values()].filter(r => !r.gone);

// ---- 고치기와 되돌리기 ----
const undos = [], redos = [];
let group = null;
const shot = r => r ? { f: { ...r.f }, gone: !!r.gone } : null;
function log(key, before, after, typing) {
  const step = { key, src: recs.get(key)?.src, before, after };
  if (group) { group.push(step); return; }
  const last = undos.at(-1);
  if (typing && last?.typing === typing && last.length === 1 && last[0].key === key && Date.now() - last.at < 1500) { last[0].after = after; last.at = Date.now(); }
  else { const g = [step]; g.typing = typing; g.at = Date.now(); undos.push(g); if (undos.length > 200) undos.shift(); }
  redos.length = 0; emit('edit');
}
export function create(src, f, key = uid()) {
  const r = { key, src, f, b: null, gid: null }; recs.set(key, r); later(key); log(key, { f, gone: true }, shot(r)); return r;
}
export function put(key, patch, typing) { // typing: 한 칸에 이어 쓰는 글을 한 번에 되돌리기 위한 이름
  const r = recs.get(key), before = shot(r); if (!r) return;
  Object.assign(r.f, patch); r.gone = false;
  if (same(before.f, r.f) && !before.gone) return;
  if (patch.done && !before.f.done) r.doneAt = new Date().toISOString(); // 구글과 맞추기 전에도 언제 끝냈는지 안다
  later(key); log(key, before, shot(r), typing);
}
export function del(key) { const r = recs.get(key); if (!r || r.gone) return; const before = shot(r); r.gone = true; r.goneAt = Date.now(); later(key); log(key, before, shot(r)); }
export function batch(fn) {
  if (group) return fn();
  group = [];
  try { return fn(); } finally { const g = group; group = null; if (g.length) { g.at = 0; undos.push(g); redos.length = 0; emit('edit'); } }
}
function replay(from, to, side) {
  const g = from.pop(); if (!g) return false;
  for (const s of side === 'before' ? [...g].reverse() : g) {
    let r = recs.get(s.key); if (!r) { if (s[side].gone) continue; recs.set(s.key, r = dead.has(s.key) ? { ...dead.get(s.key), revive: 1 } : { key: s.key, src: s.src || 'cal', b: null, gid: null }); }
    // 고친 뒤에 구글에서 새로 온 내용이 있으면 그것은 남기고, 내가 고친 부분만 되돌린다
    const to = s[side], was = s[side === 'before' ? 'after' : 'before'], f = { ...to.f };
    if (r.f) for (const k in f) if (r.f[k] !== was.f[k]) f[k] = to.f[k] === was.f[k] ? r.f[k] : k === 'desc' ? mergeRecord(was.f.desc, to.f.desc, r.f.desc).text : f[k];
    r.f = f; r.gone = to.gone; later(s.key);
  }
  g.at = 0; to.push(g); emit('edit'); return true;
}
export const undo = () => replay(undos, redos, 'before');
export const redo = () => replay(redos, undos, 'after');
export const forgetUndo = () => { undos.length = redos.length = 0; };
export const canUndo = () => undos.length > 0;
export const canRedo = () => redos.length > 0;

export async function wipe() {
  recs.forEach((_, k) => saving.add(k)); recs.clear(); for (const k in meta) delete meta[k];
  undos.length = redos.length = 0; saving.add('#'); await flush(); emit('wipe');
}
