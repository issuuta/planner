// 구글 로그인, 캘린더, 할 일. 모든 요청은 이 브라우저에서 구글로 바로 가고 다른 서버를 거치지 않는다.
import { CONFIG, APP } from '../config.js';
import * as S from './store.js';
import * as M from './model.js';
import * as O from './org.js';
import { LITE } from './brand.js';
import { RECORD, recordSay, htmlToText, textToDesc, mergeRecord, mergeTitle, parseTitle, googleColor, parseSettings, writeSettings } from './syntax.js';
import { parse, ymd, addDays, addMonths, today } from './dates.js';

const A = 'https://www.googleapis.com/auth/';
const SCOPE = { own: A + 'calendar.app.created', list: A + 'calendar.calendarlist.readonly', ...(!LITE && { edit: A + 'calendar.events', tasks: A + 'tasks' }) };
const VIEW = A + 'calendar.events.readonly'; // 2.8까지 받던 권한. 수정을 새로 허용하지 않은 사람은 이것으로 보기만 한다
const TK = LITE ? 'planner-share-token' : 'planner-token', NAME = APP.name, ABOUT = `${NAME}의 기록이 담기는 캘린더`;
const WAS = APP.was || [], isOld = c => WAS.some(n => c.summary === n || c.description?.includes(`${n}의 기록`)), isOurs = c => isOld(c) || c.summary === NAME || !!c.description?.includes(`${NAME}의 기록`);
// 화면에 적을 캘린더 이름: 구글에 실제로 있는 이름. 이름을 적어 두기 전부터 쓰던 기기는 예전 이름이다
export const calName = () => S.meta.calName || (S.meta.cal && WAS[0] || NAME);

export const status = { state: 'off', msg: '', at: 0, both: 0, clash: 0, denied: 0, missing: 0, norevive: 0 }; // off, ok, busy, wait(다시 연결), offline, error
let token = null, tell = () => {};
export const watch = fn => { tell = fn; };
const say = (state, msg = '') => { status.state = state; status.msg = msg; tell(status); };
export const ready = () => !!CONFIG.googleClientId;
export const linked = () => !!S.meta.account;
const alive = () => token && token.until > Date.now() + 30e3;
const has = s => !!token?.scope?.split(' ').includes(s);

export function boot() {
  try { token = JSON.parse(sessionStorage.getItem(TK)); } catch (_) {}
  if (!alive()) token = null;
  if (!linked()) return say('off');
  if (alive()) { say('ok'); sync(true); } else say('wait');
}
let gis = null;
const loadGis = () => gis ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = ok; s.onerror = () => { gis = null; no(new Error('offline')); }; document.head.append(s);
});
export const warm = () => { if (ready()) loadGis().catch(() => {}); }; // 누르는 순간 창이 바로 뜨도록 미리 받는다

let tried = '';
// 권한이 빠졌으면 무엇이 빠졌는지 돌려준다. 플래너 캘린더와 캘린더 목록은 꼭 있어야 하고(없으면 실패), 할 일과 다른 캘린더 보기는 사용자가 정한다
export async function connect({ again, partial } = {}) { // 구글 창은 사용자가 누른 순간에만 열 수 있다
  if (!ready()) throw new Error('noid');
  if (!globalThis.google?.accounts?.oauth2) await loadGis();
  const r = await new Promise((ok, no) => {
    google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.googleClientId, scope: Object.values(SCOPE).join(' '), ...(LITE && { include_granted_scopes: false }), // 공유판은 전에 다른 주소에서 준 권한도 이어받지 않는다
     
      callback: x => x.error ? no(new Error(x.error)) : ok(x), error_callback: x => no(new Error(x.type)),
    }).requestAccessToken(again ? { prompt: 'consent', login_hint: S.meta.account || tried } : linked() ? { prompt: '', login_hint: S.meta.account } : { prompt: 'select_account' });
  });
  token = { v: r.access_token, until: Date.now() + r.expires_in * 1000, scope: r.scope };
  const miss = Object.keys(SCOPE).filter(k => !has(SCOPE[k])), view = has(SCOPE.edit) || has(VIEW);
  if (miss.includes('own') || miss.includes('list')) { token = null; if (linked()) say('wait'); throw Object.assign(new Error('scope'), { miss }); }
  const email = (await listCalendars()).find(c => c.primary)?.id || '';
  tried = email;
  const other = !!S.meta.last && S.meta.last !== email, got = { email, miss, other, view };
  if (!partial && miss.some(k => !linked() || other || (k === 'tasks' ? S.meta.tasksOn : S.meta.readOn && !view))) return { ...got, ask: 'miss' };
  if (other) return { ...got, ask: 'other' };
  accept(email); return got;
}
export async function accept(email, fresh) { // 다른 계정으로 바꾸면: fresh면 비우고 시작, 아니면 지금 기록을 새 계정에도 넣는다
  if (S.meta.last && S.meta.last !== email) {
    if (fresh) await S.wipe();
    for (const [k, r] of [...S.recs]) if (r.src === 'main' || r.gone) { S.recs.delete(k); S.later(k); } else { r.b = null; r.gid = null; delete r.etag; delete r.list; S.later(k); }
    delete S.meta.cal; delete S.meta.calName; delete S.meta.since; delete S.meta.lists; delete S.meta.tasksAt;
  }
  S.meta.account = S.meta.last = email; S.meta.tasksOn = !LITE && has(SCOPE.tasks); S.meta.writeOn = !LITE && has(SCOPE.edit); S.meta.readOn = S.meta.writeOn || !LITE && has(VIEW); S.saveMeta();
  try { sessionStorage.setItem(TK, JSON.stringify(token)); } catch (_) {}
  say('ok'); return sync(true);
}
export function refuse() { token = null; say(linked() ? 'wait' : 'off'); }
export function disconnect() {
  try { if (token) google.accounts.oauth2.revoke(token.v, () => {}); } catch (_) {}
  token = null; try { sessionStorage.removeItem(TK); } catch (_) {}
  delete S.meta.account; S.saveMeta(); say('off');
}

async function api(url, method = 'GET', body, headers) {
  if (!alive()) { token = null; throw Object.assign(new Error('expired'), { code: 401 }); }
  let r;
  try { r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + token.v, ...(body && { 'Content-Type': 'application/json' }), ...headers }, ...(body && { body: JSON.stringify(body) }) }); }
  catch (_) { throw new Error('offline'); }
  if (r.status === 401) { token = null; try { sessionStorage.removeItem(TK); } catch (_) {} }
  if (!r.ok) { let why = ''; if (r.status === 403) try { why = (await r.json()).error?.errors?.[0]?.reason || ''; } catch (_) {} throw Object.assign(new Error('http ' + r.status), { code: r.status, busy: /limit|quota/i.test(why) }); }
  return r.status === 204 ? null : r.json();
}
let last = '';
async function pages(url, params, each) {
  let page;
  do { const r = await api(`${url}?${new URLSearchParams({ ...params, ...(page && { pageToken: page }) })}`); (r.items || []).forEach(each); last = r.updated; page = r.nextPageToken; } while (page);
}

// ---- 캘린더 ----
const G = 'https://www.googleapis.com/calendar/v3/', cals = id => `${G}calendars/${encodeURIComponent(id)}`;
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
async function listCalendars() { const out = []; await pages(G + 'users/me/calendarList', { maxResults: '250' }, c => out.push(c)); return out; }

const read = ev => ({
  title: ev.summary || '', desc: htmlToText(ev.description),
  ...(ev.start.date ? { s: ev.start.date, e: ev.end.date } : { s: Date.parse(ev.start.dateTime), e: Date.parse(ev.end.dateTime) }),
});
const when = v => typeof v === 'string' ? { date: v, dateTime: null, timeZone: null } : { dateTime: new Date(v).toISOString(), timeZone: zone(), date: null };
function body(f, b) { // 바뀐 것만 보낸다. 고치지 않은 설명과 색은 구글에 있는 그대로 둔다
  const o = {};
  if (!b || f.title !== b.title) {
    o.summary = f.title; const k = parseTitle(f.title, M.settings().cats), was = b && parseTitle(b.title, M.settings().cats);
    if (k.tag ? !was || was.k !== k.k : was?.tag) o.colorId = k.tag ? googleColor(k.k) : null;
  }
  if (!b || f.desc !== b.desc) o.description = textToDesc(f.desc);
  if (!b || f.s !== b.s || f.e !== b.e) { o.start = when(f.s); o.end = when(f.e); }
  return o;
}
function mergeFields(r, theirs) { // 구글에서 온 내용과 이 기기에서 고친 내용을 합친다
  // 보냈는지 모른 채 끊겼던 것은 빈 글에서 갈라진 것으로 보고 합친다
  const b = r.b || { ...theirs, title: recordSay(theirs.title) === null ? '' : RECORD, desc: '', notes: '' }, f = r.f, n = { ...theirs };
  for (const k in theirs) {
    if (f[k] === b[k]) continue;
    if (k === 'title') { const m = mergeTitle(b.title, f.title, theirs.title); n.title = m.text; if (m.both) status.both++; }
    else if (k === 'desc' || k === 'notes') { const m = mergeRecord(b[k], f[k], theirs[k]); n[k] = m.text; if (m.both) status.both++; }
    else n[k] = f[k];
  }
  r.f = n; r.b = theirs;
}
// 다른 캘린더는 함께 쓰는 사람이 있을 수 있어 글을 섞지 않는다. 같은 칸을 양쪽에서 고쳤으면 구글의 것을 두고 알린다
function mergeMain(r, theirs) {
  const n = { ...theirs }; for (const l of [['title'], ['desc'], ['s', 'e']]) {
    if (l.every(k => r.f[k] === r.b[k] || r.f[k] === theirs[k])) continue;
    if (l.every(k => theirs[k] === r.b[k])) for (const k of l) n[k] = r.f[k]; else status.clash++;
  }
  r.f = n; r.b = theirs;
}
// 고쳐도 되는 일정인지, 고칠 때 알려 줄 것. 이름이나 주소 같은 남의 정보는 두지 않는다
const facts = ev => ({
  lock: ev.locked || ev.eventType && ev.eventType !== 'default' ? 'type' : ev.organizer && !ev.organizer.self ? 'invite' : '',
  guests: (ev.attendees || []).filter(a => !a.self && !a.resource).length, other: !!ev.creator && !ev.creator.self && ev.creator.email !== S.meta.account,
  rich: /<[a-z]/i.test((ev.description || '').replace(/<br\s*\/?>/gi, '')), tz: [ev.start.timeZone || '', ev.end.timeZone || ''],
});
let index = null; // 구글 번호 -> 이 기기 번호
const tag = (src, gid, cal) => src + (src === 'main' ? cal : '') + gid; // 같은 일정이 두 캘린더에 있으면 번호가 같다
const find = (src, gid, cal) => index.get(tag(src, gid, cal));
const reindex = () => { index = new Map(); for (const r of S.recs.values()) if (r.gid) index.set(tag(r.src, r.gid, r.cal), r.key); };
function take(src, ev, extra) {
  const key = find(src, ev.id, extra?.cal);
  if (ev.status === 'cancelled' || !ev.start || !ev.end) return key ? lost(key) : 0;
  let r = S.recs.get(key);
  if (r && r.etag === ev.etag && (src !== 'main' || 'lock' in r)) return 0;
  const f = read(ev);
  if (!r) { r = { key: src === 'cal' ? S.uid() : 'm' + S.uid(), src, gid: ev.id, f: { ...f }, b: f }; S.recs.set(r.key, r); index.set(tag(src, ev.id, extra?.cal), r.key); }
  else src === 'main' ? mergeMain(r, f) : mergeFields(r, f);
  Object.assign(r, { ...(src === 'main' && facts(ev)), etag: ev.etag, color: ev.colorId || '', repeat: !!ev.recurringEventId, link: ev.htmlLink || '', ...extra });
  S.later(r.key); return 1;
}
function lost(key) { // 구글에서 지워졌다. 이 기기에서 그 뒤로 고친 것이 있으면 새 일정으로 살린다
  const r = S.recs.get(key); if (!r) return 0; if (r.src === 'main' && !r.gone && S.dirty(r)) status.missing++;
  index.delete(tag(r.src, r.gid, r.cal));
  if (r.src !== 'main' && !r.gone && S.dirty(r)) { r.b = null; r.gid = null; delete r.etag; } else S.recs.delete(key);
  S.later(key); return 1;
}
async function pull(src, id, from, to, extra) {
  const seen = new Set(); let n = 0;
  await pages(`${cals(id)}/events`, { singleEvents: 'true', maxResults: '2500', timeMin: parse(from).toISOString(), timeMax: parse(to).toISOString() }, ev => { seen.add(ev.id); n += take(src, ev, extra); });
  // 이 기간에 있어야 하는데 오지 않은 일정은 구글에서 지워진 것이다 (시간대 차이로 끝이 걸치는 하루씩은 빼고 본다)
  const lo = addDays(from, 1), hi = addDays(to, -1);
  for (const r of [...S.recs.values()]) if (r.src === src && r.b && r.gid && !seen.has(r.gid) && (src === 'cal' || r.cal === id)) {
    const day = v => typeof v === 'string' ? v : ymd(new Date(v)); if (day(r.b.s) < hi && day(r.b.e) > lo) n += lost(r.key);
  }
  return n;
}
// 브랜드의 공개 캘린더: 지금 가진 '일정 보기' 권한으로 읽기만 한다. 읽지 못해도 내 기록을 맞추는 일은 멈추지 않는다
async function pullOrg() {
  const list = [];
  try { await pages(`${cals(O.org.id)}/events`, { singleEvents: 'true', maxResults: '2500', timeMin: parse(addDays(today(), -400)).toISOString(), timeMax: parse(addDays(today(), 800)).toISOString() }, ev => { if (ev.status === 'cancelled' || !ev.start || !ev.end) return; const f = read(ev); list.push({ id: ev.id, t: f.title, s: f.s, e: f.e, ...(f.desc && { desc: f.desc }), ...(ev.htmlLink && { link: ev.htmlLink }) }); }); }
  catch (e) { if (e.code === 401 || e.message === 'offline') throw e; return e.code === 403 || e.code === 404 ? O.put(null) : 0; }
  return O.put(list);
}
export const pullOrgNow = async () => { if (alive() && S.meta.readOn && M.calShown('org') && O.due(6e4)) try { if (await pullOrg()) S.emit('merge'); } catch (_) {} };
async function pullNew(id, from, to) { // 지난번 뒤로 바뀐 것만 (지운 것도 함께 온다)
  let n = 0;
  await pages(`${cals(id)}/events`, { singleEvents: 'true', showDeleted: 'true', maxResults: '2500', timeMin: parse(from).toISOString(), timeMax: parse(to).toISOString(), updatedMin: S.meta.since }, ev => { n += take('cal', ev); });
  return n;
}
async function openCalendar(all) {
  const mine = all.filter(c => c.accessRole === 'owner' && !c.primary && !c.deleted);
  let c = mine.find(x => x.id === S.meta.cal) || mine.filter(isOurs).sort((a, b) => isOld(b) - isOld(a) || (a.id < b.id ? -1 : 1))[0]; // 예전 이름의 캘린더가 있으면 새로 만들지 않고 그것을 이어 쓴다. 이름은 바꾸지 않는다
  if (c && S.meta.cal !== c.id && S.meta.cal) { detach(); delete S.meta.since; }
  if (!c) {
    if (S.meta.cal) throw Object.assign(new Error('nocal'), { code: 404 }); // 지운 캘린더를 말없이 다시 만들지 않는다
    c = await api(G + 'calendars', 'POST', { summary: NAME, description: S.recs.get('settings')?.f.desc || writeSettings(ABOUT, parseSettings('')), timeZone: zone() });
  }
  S.meta.cal = c.id; S.meta.calName = c.summary || NAME; S.saveMeta(); return c;
}
function detach() { for (const r of S.recs.values()) if (r.src === 'cal' || r.src === 'set') { r.b = null; r.gid = null; delete r.etag; S.later(r.key); } }
export function remakeCalendar() { detach(); delete S.meta.cal; delete S.meta.calName; delete S.meta.since; S.saveMeta(); return sync(true); }

async function syncSettings(id) {
  const c = await api(cals(id)), theirs = { desc: c.description || '' }; let r = S.recs.get('settings');
  if (!r) { S.recs.set('settings', r = { key: 'settings', src: 'set', f: { ...theirs }, b: theirs, gid: id }); }
  else if (!r.b) { // 이 기기에서 먼저 정한 이름과 습관을 캘린더에 있던 것에 더한다
    const a = parseSettings(theirs.desc), m = parseSettings(r.f.desc);
    r.f = { desc: writeSettings(theirs.desc, { cats: { ...a.cats, ...m.cats }, cals: { ...a.cals, ...m.cals }, habits: [...new Set([...a.habits, ...m.habits])] }) }; r.b = theirs; r.gid = id;
  } else { // 켜고 끈 것은 줄이 아니라 캘린더마다 견준다. 두 기기에서 서로 다른 캘린더를 바꿔도 둘 다 남는다
    const [b, m, t] = [r.b, r.f, theirs].map(x => parseSettings(x.desc).cals), cals = { ...t }; for (const k in { ...b, ...m }) if (m[k] !== b[k]) m[k] === undefined ? delete cals[k] : cals[k] = m[k];
    mergeFields(r, theirs); const now = parseSettings(r.f.desc), keys = Object.keys({ ...now.cals, ...cals }); if (keys.some(k => now.cals[k] !== cals[k])) r.f = { desc: writeSettings(r.f.desc, { ...now, cals }) };
  }
  if (S.dirty(r)) { const sent = { ...r.f }; await api(cals(id), 'PATCH', { description: sent.desc }); r.b = sent; }
  S.later('settings');
}
async function pushEvents(id) {
  const url = `${cals(id)}/events`;
  for (const r of [...S.recs.values()]) {
    if (r.src !== 'cal' || !S.dirty(r)) continue;
    const sent = { ...r.f };
    try {
      if (r.gone) { await api(`${url}/${r.gid}`, 'DELETE'); index.delete('cal' + r.gid); r.b = null; r.gid = null; delete r.etag; S.recs.delete(r.key); }
      else if (r.b) { const ev = await api(`${url}/${r.gid}`, 'PATCH', body(sent, r.b), r.etag && { 'If-Match': r.etag }); r.b = sent; r.etag = ev.etag; }
      else {
        // 하루 기록은 날짜로 번호를 정해, 두 기기가 따로 만들어도 하나로 모이게 한다
        const day = M.day(sent.s).record === r.key && !r.redo, gid = day ? 'dr' + sent.s.replaceAll('-', '') : r.redo || r.key.replace(/[^0-9a-v]/g, '') + 'k';
        r.gid = gid;
        const ev = await api(url, 'POST', { id: gid, ...body(sent) }); r.b = sent; r.etag = ev.etag; index.set('cal' + gid, r.key); delete r.redo;
      }
    } catch (e) {
      if (r.gone && (e.code === 404 || e.code === 410)) S.recs.delete(r.key);
      else if (!r.b && e.code === 409) { // 같은 번호가 이미 있다
        const ev = await api(`${url}/${r.gid}`), other = find('cal', ev.id);
        if (ev.status === 'cancelled') { r.gid = null; r.redo = S.uid(); } // 지운 번호는 다시 쓰지 않고 새 번호로 만든다
        else if (other && other !== r.key) { const o = S.recs.get(other), m = mergeRecord('', r.f.desc, o.f.desc), t = mergeTitle('기록', r.f.title, o.f.title); o.f = { ...o.f, desc: m.text, title: t.text }; S.recs.delete(r.key); S.later(other); }
        else { r.b = { title: '기록', desc: '', s: sent.s, e: sent.e }; mergeFields(r, read(ev)); r.etag = ev.etag; index.set('cal' + ev.id, r.key); }
        again = true;
      } else if (e.code === 412) { const ev = await api(`${url}/${r.gid}`); r.etag = ''; take('cal', ev); again = true; }
      else if (e.code === 404 || e.code === 410) { lost(r.key); again = true; }
      else if (e.code === 400 || e.code === 413) { bad++; continue; } // 구글이 받지 않는 한 건 때문에 나머지가 멈추지 않게 한다
      else throw e;
    }
    S.later(r.key);
  }
}

// 다른 캘린더의 일정: 고친 칸만 보내고 장소, 참석자, 화상 회의, 알림은 건드리지 않는다. 참석자에게 알림을 보내지 않는다
let rush = false;
const HOLD = 7e3, QUIET = '?sendUpdates=none';
function mainBody(f, b, tz) {
  const o = {}, turn = typeof f.s !== typeof b.s, at = (v, z) => typeof v === 'string' ? { date: v, dateTime: null, timeZone: null } : { dateTime: new Date(v).toISOString(), ...(z || turn ? { timeZone: z || zone() } : {}), ...(turn && { date: null }) };
  if (f.title !== b.title) o.summary = f.title; if (f.desc !== b.desc) o.description = textToDesc(f.desc);
  if (turn || f.s !== b.s) o.start = at(f.s, tz?.[0]); if (turn || f.e !== b.e) o.end = at(f.e, tz?.[1]);
  return o;
}
async function pushMain() {
  for (const r of [...S.recs.values()]) {
    if (r.src !== 'main' || !S.dirty(r)) { if (r.src === 'main' && r.gone) { S.recs.delete(r.key); S.later(r.key); } continue; }
    if (r.gone && !rush) { const left = HOLD - (Date.now() - (r.goneAt || 0)); if (left > 0) { soon(left + 50); continue; } } // 지운 뒤 되돌릴 틈을 둔다
    const url = `${cals(r.cal)}/events/${encodeURIComponent(r.gid)}`, sent = { ...r.f }, tidy = () => { index.delete(tag('main', r.gid, r.cal)); S.recs.delete(r.key); };
    try {
      if (r.gone) { await api(url + QUIET, 'DELETE', null, r.etag && { 'If-Match': r.etag }); S.dead.set(r.key, { ...r, gone: false }); tidy(); }
      else {
        const ev = await api(url + QUIET, 'PATCH', r.revive ? { status: 'confirmed' } : mainBody(sent, r.b, r.tz), !r.revive && r.etag && { 'If-Match': r.etag });
        if (r.revive) { delete r.revive; S.dead.delete(r.key); r.b = read(ev); index.set(tag('main', r.gid, r.cal), r.key); if (S.dirty(r)) again = true; } else r.b = sent;
        r.etag = ev.etag;
      }
    } catch (e) {
      if (e.code === 412) { // 그 사이 누가 고쳤다. 지우려던 것이면 지우지 않고 바뀐 것을 보여 준다
        const ev = await api(url); if (r.gone) { r.gone = false; r.f = { ...r.b }; status.clash++; } r.etag = ''; take('main', ev, { cal: r.cal }); again = true;
      } else if (e.code === 404 || e.code === 410) { if (r.revive) status.norevive++; else if (!r.gone) status.missing++; tidy(); }
      else if ((e.code === 403 && !e.busy) || e.code === 400) { if (r.revive) { status.norevive++; tidy(); } else { r.f = { ...r.b }; r.gone = false; status.denied++; } again = true; }
      else throw e;
    }
    S.later(r.key);
  }
}

// ---- 할 일 ----
const T = 'https://tasks.googleapis.com/tasks/v1/';
const readTask = t => ({ title: t.title || '', notes: t.notes || '', due: (t.due || '').slice(0, 10), done: t.status === 'completed' });
async function syncTasks() {
  const lists = []; await pages(T + 'users/@me/lists', { maxResults: '100' }, l => lists.push(l.id));
  const since = S.meta.tasksAt, now = new Date(Date.now() - 6e4).toISOString(); let n = 0;
  for (const list of lists) await pages(`${T}lists/${encodeURIComponent(list)}/tasks`, { maxResults: '100', showCompleted: 'true', showHidden: 'true', showAssigned: 'true', ...(since && S.meta.lists?.includes(list) ? { showDeleted: 'true', updatedMin: since } : {}) }, t => {
    const key = find('task', t.id); let r = S.recs.get(key);
    if (t.deleted) { if (key) n += lost(key); return; }
    if (r && r.etag === t.etag) return;
    const f = readTask(t);
    if (!r) { r = [...S.recs.values()].find(x => x.tried && !x.b && !x.gone && x.f.title === f.title && x.f.due === f.due); if (r) { r.gid = t.id; r.b = { ...r.f }; index.set('task' + t.id, r.key); } } // 보내다 끊긴 할 일이 두 번 생기지 않게 한다
    if (!r) { if (!f.title) return; r = { key: 't' + S.uid(), src: 'task', gid: t.id, f: { ...f }, b: f }; S.recs.set(r.key, r); index.set('task' + t.id, r.key); } else mergeFields(r, f);
    Object.assign(r, { etag: t.etag, list, pos: t.position, link: t.webViewLink || '', doneAt: t.completed || r.f.done && r.doneAt || '' }); S.later(r.key); n++;
  });
  for (const r of [...S.recs.values()]) if (r.src === 'task' && r.list && !lists.includes(r.list)) n += lost(r.key);
  for (const r of [...S.recs.values()]) {
    if (r.src !== 'task' || !S.dirty(r)) continue;
    const sent = { ...r.f }, url = `${T}lists/${encodeURIComponent(r.list || lists[0])}/tasks`, o = {};
    try {
      if (r.gone) { await api(`${url}/${r.gid}`, 'DELETE'); index.delete('task' + r.gid); S.recs.delete(r.key); S.later(r.key); continue; }
      if (!r.b || sent.title !== r.b.title) o.title = sent.title;
      if (!r.b || sent.done !== r.b.done) { o.status = sent.done ? 'completed' : 'needsAction'; if (r.b && !sent.done) o.completed = null; }
      if (!r.b || sent.due !== r.b.due) o.due = sent.due ? sent.due + 'T00:00:00.000Z' : null;
      if (!r.b) r.tried = true;
      const t = r.b ? await api(`${url}/${r.gid}`, 'PATCH', o) : await api(url, 'POST', o);
      delete r.tried; r.b = sent; r.gid = t.id; r.etag = t.etag; r.list ||= lists[0]; r.pos = t.position; if (sent.done && t.completed) r.doneAt = t.completed; index.set('task' + t.id, r.key);
    } catch (e) {
      if (e.code === 404 || e.code === 410) { if (r.gone) S.recs.delete(r.key); else lost(r.key); }
      else if (e.code === 400) { bad++; continue; } else throw e;
    }
    S.later(r.key);
  }
  S.meta.lists = lists; S.meta.tasksAt = now; S.saveMeta();
  return n;
}
function tasksToLines() { // 할 일 권한을 주지 않았으면 이 기기에만 남지 않도록 하루 기록의 "- " 줄로 옮긴다
  for (const r of [...S.recs.values()]) if (r.src === 'task' && !r.b && !r.gone) { M.taskToLine(r); S.recs.delete(r.key); S.later(r.key); }
}

// ---- 다른 캘린더 ----
const near = () => { const m = look.slice(0, 7) + '-01'; return [addMonths(m, -1), addMonths(m, 2)]; };
const holidays = () => { for (const r of S.recs.values()) if (r.src === 'main' && r.cal.includes('#holiday@')) r.holiday = /^(공휴일|public holiday)/i.test(r.f.desc); };
const short = id => { let h = 7; for (const c of id) h = (h * 31 + c.codePointAt(0)) >>> 0; return h.toString(36); };
function named(list) { // 이름으로 고른 것을 기억한다. 이름이 겹치는 캘린더끼리는 서로 바뀌지 않게 캘린더 번호를 줄여 붙인다
  const title = c => (c.primary ? '기본 캘린더' : c.summaryOverride || c.summary || '이름 없는 캘린더').replace(/\s+/g, ' ').trim(), all = [M.OWN, M.TASK, O.org?.name, ...list.map(title)], rank = c => c.primary ? 0 : c.id.includes('#holiday@') ? 2 : c.selected ? 1 : 3;
  return [...list].sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1)).map(c => {
    const name = title(c), key = all.filter(x => x === name).length > 1 ? `${name} (${short(c.id)})` : name;
    return { id: c.id, key, name, base: !!c.selected, write: /^(owner|writer)$/.test(c.accessRole) && !c.id.includes('#holiday@'), ...(c.primary && { mine: 1 }), ...(c.id.includes('#holiday@') && { holiday: 1 }) };
  });
}
// 구글에서 꺼 둔 캘린더를 켰을 때: 다음 맞추기를 기다리지 않고 그 캘린더만 받아 온다. 받았거나 이미 있으면 true
export async function fetchCal(id) {
  if ([...S.recs.values()].some(r => r.src === 'main' && r.cal === id)) return true;
  if (!alive()) return false; if (running) { again = wantAll = true; return true; }
  running = true;
  try { reindex(); const [from, to] = near(); await pull('main', id, from, to, { cal: id }); holidays(); S.emit('merge'); return true; } catch (e) { if (e.code === 401) say('wait'); return false; }
  finally { running = false; if (again) soon(150, true); }
}

// ---- 차례 ----
let running = false, again = false, timer = 0, wait = 0, bad = 0, wide = 0, look = today();
export const stale = () => Date.now() - wide > 12e4;
export const lookAt = d => { const moved = d.slice(0, 7) !== look.slice(0, 7); look = d; if (moved && linked() && alive()) soon(150, true); };
let wantAll = false;
export function soon(ms = 4000, all) { if (!linked()) return; wantAll ||= !!all; clearTimeout(timer); timer = setTimeout(() => sync(), Math.max(ms, wait)); }
export async function sync(all) {
  if (!linked()) return;
  wantAll ||= !!all;
  if (running) { again = true; return; }
  if (!alive()) return say('wait');
  running = true; clearTimeout(timer); for (const k of ['both', 'clash', 'denied', 'missing', 'norevive']) status[k] = 0; say('busy');
  let turns = 0;
  try {
    do {
      again = false; bad = 0; let n = 0;
      const full = wantAll || !S.meta.since || Date.now() - wide > 9e5; wantAll = false;
      reindex();
      const [from, to] = near(), far = addDays(today(), 400);
      const others = full || !S.meta.cal ? await listCalendars() : null;
      const cal = others ? (await openCalendar(others)).id : S.meta.cal;
      const set = S.recs.get('settings'); if (full || set && S.dirty(set)) await syncSettings(cal);
      if (!S.meta.tasksOn) tasksToLines();
      const end = to > far ? to : far;
      try { n += full ? await pull('cal', cal, from, end) : await pullNew(cal, from, end); } catch (e) { if (e.code !== 410) throw e; delete S.meta.since; again = true; continue; }
      if (last) S.meta.since = last;
      await pushEvents(cal); await pushMain();
      if (S.meta.tasksOn) n += await syncTasks();
      if (full && S.meta.readOn) {
        S.meta.cals = named(others.filter(c => c.id !== cal && c.id !== O.org?.id && !c.deleted && c.accessRole !== 'freeBusyReader'));
        const show = S.meta.cals.filter(c => c.base || M.calOn(c)); // 플래너에서 끈 것도 구글에서 보이게 둔 것이면 받아 두어, 다시 켜면 바로 보인다
        for (const c of show) try { n += await pull('main', c.id, from, to, { cal: c.id }); } catch (e) { if (e.code !== 403 && e.code !== 404) throw e; }
        for (const r of [...S.recs.values()]) if (r.src === 'main' && !S.dirty(r) && !show.some(c => c.id === r.cal)) { S.recs.delete(r.key); S.later(r.key); n++; }
        holidays();
      }
      if (full && S.meta.readOn && M.calShown('org') && O.due(36e5)) n += await pullOrg();
      if (full) wide = Date.now();
      if (n || status.both || status.denied || status.missing || again) S.emit('merge');
    } while (again && ++turns < 4);
    status.at = Date.now(); wait = 0; S.saveMeta(); await S.flush();
    bad ? say('error', 'bad') : say('ok');
  } catch (e) {
    S.emit('merge');
    if (e.code === 401) say('wait');
    else if (e.message === 'offline') { say('offline'); soon(30e3); }
    else if (e.message === 'nocal' || (e.code === 404)) say('error', 'nocal');
    else { wait = Math.min(3e5, (wait || 5e3) * 2); say('error', e.code === 403 || e.code === 429 ? 'limit' : 'google'); soon(); if (!e.code) console.error(e); }
  } finally { running = false; }
}
const idle = async () => { for (let i = 0; i < 300 && running; i++) await new Promise(r => setTimeout(r, 100)); };
export async function sendAll() { await idle(); if (alive() && S.waiting()) { rush = true; try { await sync(true); } finally { rush = false; } } } // 연결을 끊기 전에 못 보낸 것을 보내 본다
// 공용 컴퓨터를 떠날 때: 다 보낸 것을 확인한 뒤에만 이 기기에서 지운다. 못 보낸 것이 있으면 그 수(모르면 -1)를 돌려주고 그대로 둔다.
// 구글 쪽 허용은 거두지 않는다. 거두면 본인의 다른 기기 연결까지 끊긴다.
export async function leave() {
  await idle();
  rush = true; try { await sync(true); } finally { rush = false; } if (S.waiting() || status.state !== 'ok') return S.waiting() || -1;
  token = null; try { sessionStorage.removeItem(TK); } catch (_) {}
  clearTimeout(timer); await S.wipe(); say('off'); return 0;
}
export async function searchGoogle(q) { // 아직 펼쳐 보지 않은 달까지 구글에서 찾아 온다 (앱 캘린더)
  if (!alive() || !S.meta.cal || running) return;
  reindex();
  let n = 0; await pages(`${cals(S.meta.cal)}/events`, { singleEvents: 'true', maxResults: '250', q }, ev => { n += take('cal', ev); });
  if (n) S.emit('merge');
}
