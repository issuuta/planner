// 화면이 쓰는 모양: 하루에 무엇이 있는지 모으고, 고치는 일을 일정과 할 일의 글자로 바꾼다.
import { APP } from '../config.js';
import * as S from './store.js';
import * as O from './org.js';
import { REST, MEAL, PENS, COLORS, parseTitle, writeTitle, parseRecord, parseLine, writeLine, setLine, addLine, setDiary as putDiary, recordSay, recordTitle, parseSettings, writeSettings } from './syntax.js';
import { parse, ymd, addDays, addMonths, daysBetween, monthDays, pad, WEEK, dow, today, HOLIDAYS } from './dates.js';
import { LITE } from './brand.js';

export const D0 = 360, D1 = 1800; // 하루는 아침 6시에 시작해 다음 날 아침 6시에 끝난다
export const at = (day, min) => { const d = parse(day); d.setHours(0, min, 0, 0); return d.getTime(); };
const minute = (day, ms) => { const d = new Date(ms); return daysBetween(day, ymd(d)) * 1440 + d.getHours() * 60 + d.getMinutes(); };
const homeDay = ms => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes() < D0 ? addDays(ymd(d), -1) : ymd(d); };

// ---- 설정 (앱 캘린더의 설명) ----
const settingsText = () => S.recs.get('settings')?.f.desc || '';
let sv = -1, sc = null;
export function settings() { if (sv !== S.rev()) { sc = parseSettings(settingsText()); sv = S.rev(); } return sc; }
export const catName = k => k === MEAL ? '식사' : settings().cats[k] || COLORS[k - 1]?.cat || '';
export function saveSettings(patch) {
  const text = writeSettings(settingsText() || `${APP.name}의 기록이 담기는 캘린더`, { ...settings(), ...patch });
  if (S.recs.has('settings')) S.put('settings', { desc: text }); else S.create('set', { desc: text }, 'settings');
}

// ---- 캘린더 켜고 끄기 ----
// 플래너 화면에서만 감춘다. 구글의 설정과 일정은 그대로다. 고른 것은 플래너 캘린더의 설명에 적혀 다른 기기에도 이어지고,
// 고르지 않은 것은 처음 상태를 따른다(구글에서 보이게 둔 캘린더는 켜짐). S.meta.cals는 google.js가 받아 둔 구글의 캘린더 목록
export const OWN = '플래너 일정', TASK = '할 일';
export const calendars = () => [{ id: 'own', key: OWN, base: true }, { id: 'task', key: TASK, base: true }, ...(O.org ? [{ id: 'org', key: O.org.name, base: true }] : []), ...(S.meta.readOn ? S.meta.cals || [] : [])];
export const calOn = c => settings().cals[c.key] ?? !!c.base;
export const calShown = id => { const c = calendars().find(x => x.id === id); return !c || calOn(c); };
export function setCal(c, on) { const cals = { ...settings().cals }; delete cals[c.key]; if (on !== !!c.base) cals[c.key] = on; saveSettings({ cals }); }
export const woke = { t: '' };
function wake(id) { if (calShown(id)) return; const c = calendars().find(x => x.id === id); setCal(c, true); woke.t = c.key; } // 꺼 둔 채 새로 적으면 적은 것이 안 보이므로 다시 켠다

// ---- 모으기 ----
const DISH = /^(아침|점심|저녁|야식|식사)$/, hhmm = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const LONG = 400; // 여러 날 일정은 이만큼까지 날마다 보여 준다
let iv = -1, map = null;
const blank = () => ({ record: null, say: '', diary: '', items: [], blocks: [], allday: [], timed: [], org: [], holiday: '', pen: '', stamps: [] });
function build() {
  if (iv === S.rev()) return map;
  map = new Map(); map.undated = []; map.ddays = []; map.bars = []; map.habits = new Map(); iv = S.rev();
  const day = d => map.get(d) || map.set(d, blank()).get(d);
  const { cats } = settings(), off = new Set(calendars().filter(c => !calOn(c)).map(c => c.id)), hide = off.has('own');
  const item = (d, x) => {
    if (x.type === 'todo' && off.has('task')) return;
    if (x.type === 'pen') { day(d).pen = x.t; return; }
    if (x.type === 'stamp') { day(d).stamps.push(x); return; }
    day(d).items.push(x);
    if (x.type === 'dday') map.ddays.push({ ...x, day: d });
    if (x.type === 'habit') { const m = d.slice(0, 7); (map.habits.get(m) || map.habits.set(m, new Set()).get(m)).add(x.t); }
  };
  if (LITE) for (const d in HOLIDAYS) day(d).holiday = HOLIDAYS[d];
  for (const r of S.recs.values()) {
    if (r.gone || r.src === 'set') continue;
    const f = r.f, p = parseTitle(f.title, cats, r.color);
    if (r.src === 'main' && off.has(r.cal)) continue;
    if (r.src === 'task') {
      if (off.has('task')) continue;
      const st = f.done ? p.st === 'moved' ? 'moved' : 'done' : p.st;
      const x = { type: 'todo', key: r.key, line: 'task', t: p.t, k: p.tag ? p.k : 0, st, done: st === 'done', day: f.due || '', doneAt: r.doneAt || '', pos: r.pos || 'z' + r.key };
      if (f.due) day(f.due).items.push(x); else map.undated.push(x);
      continue;
    }
    const ro = r.src === 'main';
    if (typeof f.s === 'string') { // 종일
      if (r.holiday) { if (!day(f.s).holiday) day(f.s).holiday = f.title; continue; }
      const say = ro ? null : recordSay(f.title), d = f.s;
      if (say !== null) {
        const o = day(d); if (!o.record || r.key < o.record) o.record = r.key;
        o.say = o.say && say ? `${o.say} / ${say}` : o.say || say;
        const c = parseRecord(f.desc); o.diary = o.diary && c.diary ? `${o.diary}\n${c.diary}` : o.diary || c.diary;
        c.items.forEach(i => item(d, { ...i, key: r.key }));
        continue;
      }
      const m = parseLine(f.title);
      if (!m && !ro && hide) continue;
      if (m) item(d, { ...m, key: r.key, line: 'title', ro });
      else {
        const n = Math.max(1, daysBetween(f.s, f.e)), b = { key: r.key, t: p.t || (p.tag ? catName(p.k) : '(제목 없음)'), k: p.k, ro, n };
        for (let i = 0; i < Math.min(LONG, n); i++) day(addDays(d, i)).allday.push({ ...b, i, first: i === 0 });
        if (n > 1) map.bars.push({ ...b, from: d, to: addDays(d, n - 1) });
      }
      if (!ro) parseRecord(f.desc).items.forEach(i => item(d, { ...i, key: r.key }));
      continue;
    }
    if (!ro && hide) continue;
    let d = homeDay(f.s);
    const auto = p.tag && (!p.t || p.t === catName(p.k)), first = d, meal = p.tag && p.k === MEAL, long = f.e - f.s >= 864e5; // 하루를 넘게 이어지는 일정은 달과 주에서 막대로 잇는다
    if (!long && !auto && !(meal && DISH.test(p.t))) day(ymd(new Date(f.s))).timed.push({ key: r.key, t: p.t || '(제목 없음)', k: p.k, ro, s: f.s, e: f.e, at: hhmm(f.s) });
    if (long) map.bars.push({ timed: 1, s: f.s, e: f.e, key: r.key, t: p.t || (p.tag ? catName(p.k) : '(제목 없음)'), k: p.k, ro, from: ymd(new Date(f.s)), to: ymd(new Date(f.e - 1)) });
    for (let n = 0; n < LONG; n++, d = addDays(d, 1)) {
      const s = minute(d, f.s), e = Math.max(minute(d, f.e), s + 5);
      if (e <= D0) break;
      day(d).blocks.push({ key: r.key, s: Math.max(s, D0), e: Math.min(e, D1), rs: s, re: e, k: p.k, meal, long, t: p.t || (p.tag ? catName(p.k) : '(제목 없음)'), auto, ro, tag: p.tag, repeat: !!r.repeat, own: !ro && !r.repeat && d === first && e <= D1 });
      if (e <= D1) break;
    }
  }
  const mine = new Set([...S.recs.values()].filter(r => !hide && !r.gone && r.src === 'cal').map(r => r.f.title + '|' + r.f.s + '|' + r.f.e));
  if (!off.has('org')) for (const e of O.events()) { // 브랜드의 공개 일정. 내 일정으로 담은 것은 내 것만 보인다
    if (mine.has(e.t + '|' + e.s + '|' + e.e)) continue;
    const all = typeof e.s === 'string', from = all ? e.s : ymd(new Date(e.s)), n = Math.max(1, all ? daysBetween(e.s, e.e) : e.e - e.s >= 864e5 ? daysBetween(from, ymd(new Date(e.e - 1))) + 1 : 1), b = { key: 'org' + e.id, t: e.t || '(제목 없음)', k: 0, ro: true, org: 1, n, ...(!all && { s: e.s, e: e.e }) };
    for (let i = 0; i < Math.min(LONG, n); i++) day(addDays(from, i)).org.push({ ...b, i, at: all || i ? '' : hhmm(e.s) });
    if (n > 1) map.bars.push({ ...b, from, to: addDays(from, n - 1) });
  }
  for (const o of map.values()) {
    o.org.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
    o.blocks.sort((a, b) => a.s - b.s || b.e - a.e); o.timed.sort((a, b) => a.s - b.s);
    o.items.sort((a, b) => a.type === 'todo' && b.type === 'todo' && a.line === 'task' && b.line === 'task' ? (a.pos < b.pos ? -1 : 1) : 0);
  }
  map.undated.sort((a, b) => a.pos < b.pos ? -1 : 1);
  map.bars.sort((a, b) => (a.org || 0) - (b.org || 0) || (a.from < b.from ? -1 : a.from > b.from ? 1 : a.to > b.to ? -1 : a.to < b.to ? 1 : a.key < b.key ? -1 : 1));
  return map;
}
const EMPTY = blank();
export const day = d => build().get(d) || EMPTY;
export const of = (d, type) => day(d).items.filter(i => i.type === type);
// 한 줄(한 주)에 걸치는 여러 날 일정: 몇 번째 칸부터 몇 칸, 몇 번째 층인지. 층이 lanes를 넘으면 그 날들의 '더 있음'으로 센다
// 브랜드의 일정은 내 일정 다음에 놓는다. see(날, 막대 층 수)가 그날 보이는 내 것의 줄 수를 알려 주면, 내 것을 밀어낼 자리에는 가는 줄(thin)로만 긋는다
export function bars(from, len, lanes, see) {
  const to = addDays(from, len - 1), top = Array(len).fill(0), over = Array(len).fill(0), used = [], line = [], list = []; let mine = null;
  const put = (rows, a, z) => { let l = 0; while (rows[l]?.some(([x, y]) => a <= y && z >= x)) l++; return l; };
  for (const b of build().bars) {
    if (b.from > to || b.to < from) continue;
    const a = Math.max(0, daysBetween(from, b.from)), z = Math.min(len - 1, daysBetween(from, b.to)), seg = { ...b, at: a, len: z - a + 1, open: b.from >= from, shut: b.to <= to }; let l = put(used, a, z);
    if (b.org && see) {
      mine ||= [...top]; let push = l >= lanes; for (let i = a; i <= z; i++) if (see(i, Math.max(l + 1, top[i])) < see(i, mine[i], true)) push = true;
      if (push && (l = put(line, a, z)) < 2) { (line[l] ||= []).push([a, z]); list.push({ ...seg, lane: l, thin: 1 }); continue; }
      if (push) l = lanes;
    }
    if (l >= lanes) { for (let i = a; i <= z; i++) over[i]++; continue; }
    (used[l] ||= []).push([a, z]); for (let i = a; i <= z; i++) top[i] = Math.max(top[i], l + 1);
    list.push({ ...seg, lane: l });
  }
  return { list, top, over };
}
// 달력 목록에 적는 그날의 일정: 종일, 여러 날, 그다음 시작 시간 순서. 이름 없이 칠한 칸과 끼니는 시간표에만 둔다.
// 하루 한 쪽은 새벽 6시부터라 새벽 일정이 앞날 쪽에 적히지만, 목록에서는 달력의 날짜를 따른다
export function events(d) {
  const o = day(d), long = build().bars.filter(b => b.timed && b.from <= d && d <= b.to).map(b => { const i = daysBetween(b.from, d); return { ...b, i, n: daysBetween(b.from, b.to) + 1, at: i ? '' : hhmm(b.s) }; });
  return [...o.allday, ...long, ...o.timed, ...o.org];
}
// 목록 한 줄의 때. [왼쪽 칸, 제목 오른쪽]. 몇째 날인지(2/17)는 날짜로 읽히므로 실제 기간을 적는다
const dot = (d, y) => `${y ? d.slice(2, 4) + '.' : ''}${+d.slice(5, 7)}.${+d.slice(8)}`;
export function whenOf(b, d) {
  const end = b.e > b.s ? hhmm(b.e) : '', from = addDays(d, -(b.i || 0)), to = addDays(from, (b.n || 1) - 1);
  if (b.n > 1) {
    const y = b.n > 366, range = `${dot(from, y)} - ${dot(to, y)}`, mid = end === '00:00' ? '24:00' : end; // 자정에 끝나면 그 전날 밤 12시로 적는다
    return !end ? ['기간', range] : !b.i ? [b.at, `${dot(to, y)} ${mid}까지`] : b.i === b.n - 1 ? ['기간', `${mid}까지`] : ['기간', range];
  }
  if (!b.at) return ['종일', ''];
  const on = ymd(new Date(b.s)), off = end && ymd(new Date(b.e)); return [b.at, !end ? '' : off === on ? `${end}까지` : end === '00:00' ? '24:00까지' : `다음 날 ${end}까지`];
}
// 한 주의 일정을 하나에 한 줄씩. 여러 날 일정도 한 번만 넣는다. on은 왼쪽에 적는 날짜나 기간
export function agenda(a, z) {
  const seen = new Set(), out = [];
  for (let d = a; d <= z; d = addDays(d, 1)) for (const b of events(d)) {
    if (seen.has(b.key)) continue; seen.add(b.key);
    const from = addDays(d, -(b.i || 0)), to = addDays(from, (b.n || 1) - 1), y = b.n > 366;
    out.push({ ...b, from, on: b.n > 1 ? `${dot(from, y)} - ${dot(to, y)}` : `${dot(d)} ${WEEK[dow(d)]}`, at: b.n > 1 ? '' : b.at });
  }
  return out.sort((x, y) => x.from < y.from ? -1 : x.from > y.from ? 1 : 0);
}
export const undated = () => build().undated;
// 할 일 상자: 보는 동안(달, 주, 날)의 할 일은 남은 것 먼저 날짜 순서로, 날짜 없는 것은 따로. 다른 날로 넘긴 것은 그날 쪽에만 보인다
const left = l => [...l.filter(x => x.st !== 'done'), ...l.filter(x => x.st === 'done')];
export function tasks(a, z) { const out = []; for (let d = a; d <= z; d = addDays(d, 1)) for (const x of of(d, 'todo')) if (todoOf(x).st !== 'moved') out.push({ ...x, on: d }); return left(out); }
// 날짜 없는 것은 오늘이 든 화면에만. 끝낸 것은 끝낸 그날까지만 보이고, 전체 목록의 '끝낸 일'에는 계속 남는다
const doneOn = x => x.doneAt.length > 10 ? ymd(new Date(x.doneAt)) : x.doneAt; // 예전 판은 날짜만 적어 두었다
export function someday(a, z) { const t = today(); return t < a || t > z ? [] : left(undated().filter(x => x.st !== 'moved' && (!x.done || doneOn(x) === t))); }
export const allUndated = () => left(undated().filter(x => x.st !== 'moved'));
export const month = (d, type) => { const m = d.slice(0, 7), out = []; for (let i = 1; i <= monthDays(d); i++) out.push(...of(`${m}-${pad(i)}`, type)); return out; };
export const ddays = from => build().ddays.filter(x => x.day >= from).sort((a, b) => a.day < b.day ? -1 : 1);
export const habits = d => [...new Set([...settings().habits, ...(build().habits.get(d.slice(0, 7)) || [])])];
export const habitOn = (d, name) => of(d, 'habit').some(i => i.t === name);

// ---- 하루 기록 고치기 ----
const record = d => S.recs.get(day(d).record);
function tidyRecord(key) { // 비게 된 기록은 캘린더에서도 지워 깨끗하게 둔다
  const r = S.recs.get(key); if (r && recordSay(r.f.title) === '' && !r.f.desc.trim()) S.del(key);
}
export function addMark(d, type, t, done) {
  const line = writeLine(type, t, done), r = record(d);
  if (r) S.put(r.key, { desc: addLine(r.f.desc, line) });
  else S.create('cal', { title: recordTitle(''), desc: line, s: d, e: addDays(d, 1) });
}
export function setSay(d, t) {
  const r = record(d);
  if (r) S.put(r.key, { title: recordTitle(t) }, 'say'); else if (t.trim()) S.create('cal', { title: recordTitle(t), desc: '', s: d, e: addDays(d, 1) });
}
export function setDiary(d, t) {
  const r = record(d);
  if (r) S.put(r.key, { desc: putDiary(r.f.desc, t) }, 'diary'); else if (t.trim()) S.create('cal', { title: recordTitle(''), desc: putDiary('', t), s: d, e: addDays(d, 1) });
}
export const sweep = d => { const r = record(d); if (r) tidyRecord(r.key); };
export function setItem(x, patch) {
  const r = S.recs.get(x.key); if (!r || r.src === 'main') return false;
  const n = { ...x, ...patch };
  if (x.line === 'task') S.put(r.key, { title: writeTitle(n.k, n.t, n.st), done: n.st === 'done' || n.st === 'moved' }, Object.keys(patch).join() === 't' ? 'task' : undefined);
  else {
    const line = writeLine(x.type, n.t, x.type === 'todo' ? n.st : n.done);
    if (x.line === 'title') S.put(r.key, { title: line }, 'item'); else S.put(r.key, { desc: setLine(r.f.desc, x.line, line) }, 'item' + x.line);
  }
  return true;
}
export function dropItem(x) {
  const r = S.recs.get(x.key); if (!r || r.src === 'main') return false;
  S.batch(() => { if (x.line === 'task') S.del(r.key); else if (x.line === 'title') S.del(r.key); else { S.put(r.key, { desc: setLine(r.f.desc, x.line, null) }); tidyRecord(r.key); } });
  return true;
}
export function toggleHabit(d, name) {
  const on = of(d, 'habit').filter(i => i.t === name);
  if (on.length) return on.map(dropItem).some(Boolean);
  addMark(d, 'habit', name); return true;
}
export function addDday(d, t) { S.create('cal', { title: writeLine('dday', t), desc: '', s: d, e: addDays(d, 1) }); }

// ---- 할 일: 구글 할 일에, 권한이 없으면 하루 기록의 "- " 줄에 ----
export const tasksOn = () => !S.meta.account || !!S.meta.tasksOn;
export function addTodo(d, t, k = 0) {
  wake('task');
  if (tasksOn()) S.create('task', { title: writeTitle(k, t), notes: '', due: d || '', done: false });
  else addMark(d || ymd(new Date()), 'todo', writeTitle(k, t));
}
export function taskToLine(r) { const p = parseTitle(r.f.title, settings().cats); addMark(r.f.due || ymd(new Date()), 'todo', writeTitle(p.tag ? p.k : 0, p.t), r.f.done ? p.st === 'moved' ? 'moved' : 'done' : p.st); }
export const todoOf = x => x.line === 'task' ? x : { ...x, ...(p => ({ t: p.t, k: p.tag ? p.k : 0 }))(parseTitle(x.t, settings().cats)) };
export function setTodo(x, patch) {
  if (x.line === 'task') return setItem(x, patch);
  const n = { ...todoOf(x), ...patch }; return setItem(x, { t: writeTitle(n.k, n.t), st: n.st });
}
export function passTodo(x, d) { // 이 날에는 →를 남기고 d에 새로 적는다
  const n = todoOf(x); return S.batch(() => { if (!setTodo(x, { st: 'moved' })) return false; addTodo(d, n.t, n.k); return true; });
}
// 할 일 창에서 저장: 이름, 색, 표시, 날짜를 한 번에 바꾼다. from은 지금 적힌 날, d는 옮길 날(없으면 '')
export function saveTodo(x, from, { t, k, st, d }) {
  return S.batch(() => {
    const n = { t, k, ...(st !== undefined && st !== 'moved' && { st }) }, o = todoOf(x); let y = x;
    if (t !== o.t || k !== o.k || 'st' in n && n.st !== o.st) { if (!setTodo(x, n)) return false; y = x.line === 'task' ? { ...x, ...n } : { ...x, t: writeTitle(k, t), st: n.st ?? x.st }; }
    if (st === 'moved') return o.st === 'moved' || passTodo(y, addDays(from, 1));
    if (d !== from) moveTodo(y, d); return true;
  });
}
export function moveTodo(x, d) {
  S.batch(() => { if (x.line === 'task') S.put(x.key, { due: d }); else { const n = todoOf(x); if (dropItem(x)) addTodo(d, n.t, n.k); } });
}

// ---- 시간표 ----
// 종일이면 s, e는 날짜(e는 끝난 다음 날), 시간이 있으면 때. 이름과 색을 그대로 두면 구글에 적힌 제목도 건드리지 않는다
export function saveEvent(key, { s, e, k, t, desc }) {
  if (!key) { wake('own'); return S.create('cal', { title: writeTitle(k, t), desc: desc || '', s, e }).key; }
  const r = S.recs.get(key), p = parseTitle(r.f.title, settings().cats, r.color), same = p.k === k && (p.t || (p.tag ? catName(p.k) : '')) === t;
  S.put(key, { ...(!same && { title: writeTitle(k, t) }), s, e, ...(desc != null && { desc }) }); return key;
}
// 다른 캘린더의 일정을 못 고치는 까닭. 고쳐도 되면 ''. cal: 보기만 되는 캘린더, invite: 초대받은 일정, type: 생일처럼 구글이 만든 일정, perm: 수정을 허용하지 않음
export const calOf = r => (S.meta.cals || []).find(c => c.id === r.cal);
export const lockOf = r => !calOf(r)?.write ? 'cal' : r.lock || (S.meta.writeOn ? '' : 'perm');
export function saveMain(key, { s, e, t, desc }) { // 제목은 적힌 글자 그대로 다루고, 플래너의 표시([노랑] 같은)를 붙이지 않는다
  const r = S.recs.get(key); if (!r || lockOf(r)) return false;
  S.put(key, { ...(t !== r.f.title.trim() && { title: t }), s, e, ...(desc != null && !r.rich && desc !== r.f.desc.trim() && { desc }) }); return true;
}
export function titleOf(r) { const p = parseTitle(r.f.title, settings().cats, r.color), auto = p.tag && (!p.t || p.t === catName(p.k)); return { k: p.k, auto, t: p.t || (p.tag ? catName(p.k) : '') }; }
export const keepEvent = f => { wake('own'); return S.create('cal', f); };
const mk = (d, s, e, title, desc = '') => S.create('cal', { title, desc, s: at(d, s), e: at(d, e) });
export function erase(d, s, e, keep) { // 다른 캘린더의 일정, 되풀이 일정, 날을 넘는 일정은 건드리지 않는다
  S.batch(() => {
    for (const b of day(d).blocks.slice()) {
      if (!b.own || b.key === keep || b.e <= s || b.s >= e) continue;
      if (b.s >= s && b.e <= e) S.del(b.key);
      else if (b.s < s && b.e > e) { const f = S.recs.get(b.key).f; S.put(b.key, { e: at(d, s) }); mk(d, e, b.e, f.title, f.desc); }
      else S.put(b.key, b.s < s ? { e: at(d, s) } : { s: at(d, e) });
    }
  });
}
export function paint(d, s, e, k, t = '') {
  return S.batch(() => {
    // 같은 색에 이어 칠하면 한 덩어리로 늘린다. 이름을 붙인 일정에 맞닿기만 한 것은 따로 둔다.
    const near = t ? [] : day(d).blocks.filter(b => b.own && b.k === k && b.tag && (b.auto ? b.s <= e && b.e >= s : b.s < e && b.e > s));
    const main = near.find(b => !b.auto) || near[0];
    const from = Math.min(s, ...near.map(b => b.s)), to = Math.max(e, ...near.map(b => b.e));
    const names = near.filter(b => !b.auto).map(b => b.t).join(' / ') || t || catName(k);
    near.forEach(b => b !== main && S.del(b.key));
    erase(d, from, to, main?.key);
    if (main) { S.put(main.key, { title: writeTitle(k, names), s: at(d, from), e: at(d, to) }); return main.key; }
    return mk(d, from, to, writeTitle(k, names)).key;
  });
}
const counted = list => list.filter(b => b.tag && !b.long && b.k !== REST && b.k !== MEAL);
export function total(list) {
  let sum = 0, end = D0;
  for (const b of counted(list)) { const a = Math.max(b.s, end); if (b.e > a) { sum += b.e - a; end = b.e; } }
  return sum;
}
export function byColor(lists) { const o = {}; for (const l of lists) for (const b of counted(l)) o[b.k] = (o[b.k] || 0) + b.e - b.s; return o; }
export function byColorAll(list) { const o = {}; for (const b of list) if (b.tag && !b.long && b.k !== MEAL) o[b.k] = (o[b.k] || 0) + b.e - b.s; return o; }
export function lanes(list) { // 겹친 일정은 칸을 나눠 그린다
  const out = []; let g = [], end = -1;
  const close = () => { const n = Math.min(3, Math.max(1, ...g.map(b => b.lane + 1))); g.forEach(b => { b.lanes = n; b.lane = Math.min(b.lane, n - 1); }); g = []; };
  for (const x of list) {
    const b = { ...x }; if (b.s >= end) { close(); end = -1; }
    const used = g.filter(y => y.e > b.s).map(y => y.lane); b.lane = 0; while (used.includes(b.lane)) b.lane++;
    g.push(b); out.push(b); end = Math.max(end, b.e);
  }
  close(); return out;
}
export const clock = m => `${Math.floor(m / 60) % 24}:${pad(m % 60)}`;

// ---- 꾸미기: 그날의 펜 색과 도장 ----
export const penName = d => day(d).pen || PENS[[5, 0, 2, 1, 3, 4, 1][new Date(at(d, 720)).getDay()]][0];
export const penColor = d => PENS.find(p => p[0] === penName(d))[1];
function swapLine(d, type, t) { // 하루에 하나뿐인 표시를 바꾼다
  const r = record(d); if (!r) { if (t) addMark(d, type, t); return; }
  const l = r.f.desc.split('\n'), bar = l.findIndex(x => /^\s*-{3,}\s*$/.test(x)), i = l.findIndex((x, n) => (bar < 0 || n < bar) && parseLine(x)?.type === type);
  if (i < 0) { if (t) addMark(d, type, t); } else { S.put(r.key, { desc: setLine(r.f.desc, i, t ? writeLine(type, t) : null) }); tidyRecord(r.key); }
}
export const setPen = (d, name) => swapLine(d, 'pen', name);
export const setStamp = (d, t) => swapLine(d, 'stamp', t);

// ---- 찾기 ----
export function search(q) {
  q = q.trim().toLowerCase(); if (!q) return [];
  const out = [], hit = (d, what, t) => t && t.toLowerCase().includes(q) && out.push({ day: d, what, t });
  for (const [d, o] of build()) {
    hit(d, '한마디', o.say); hit(d, '데일리', o.diary);
    o.items.forEach(i => hit(d, { todo: '할 일', goal: '목표', memo: '쪽지', month: '이달의 메모', habit: '습관', dday: '디데이' }[i.type], todoOf(i).t));
    o.blocks.forEach(b => b.rs >= D0 && hit(d, clock(b.s), b.t)); o.allday.forEach(b => b.first && hit(d, '종일', b.t)); o.org.forEach(b => b.i || hit(d, O.org.name, b.t));
  }
  build().undated.forEach(i => hit('', '할 일', i.t));
  return out.sort((a, b) => a.day < b.day ? 1 : -1);
}
export { addMonths };
